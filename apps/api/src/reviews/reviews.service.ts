import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { PoolClient } from 'pg';
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { Principal } from '../auth.js';
import { Database } from '../database.js';
import { reviewAttachments, reviews } from '../db/index.js';
import { DiscoveryRecordCatalog } from './discovery-records.js';
import { SubmitReviewDto } from './dto.js';
import {
  MAX_EVIDENCE_PER_REVIEW,
  PrivateEvidenceStorage,
  detectAndValidateEvidenceFile,
} from './evidence-storage.js';
import type { AllowedEvidenceMime, EvidenceKind } from './evidence-storage.js';

export const PUBLIC_ELIGIBLE_STATE = 'PUBLISHED' as const;
export type PublicationState = 'PUBLISHED' | 'SUBMITTED' | 'HIDDEN' | 'REJECTED' | 'REMOVED';
export type ModerationVisibility = 'VISIBLE' | 'HIDDEN';
export type ModerationAction = 'HIDE' | 'RESTORE';

export type UploadedEvidenceFile = {
  buffer: Buffer;
  originalname?: string;
  mimetype?: string;
  size?: number;
};

export type PublicReviewItem = {
  id: string;
  rating: number;
  content: string;
  submittedAt: string;
};

export type PublicReviewPage = {
  reviews: PublicReviewItem[];
  count: number;
  averageRating: number | null;
};

export type SubmitReviewResult = {
  reviewId: string;
  submissionStatus: 'SUBMITTED';
  publicationState: PublicationState;
};

export type UploadEvidenceResult = {
  evidenceId: string;
  uploadStatus: 'COMPLETE';
};

export type ReviewModerationTarget = {
  id: string;
  discoveryRecordId: string;
  version: number;
  visibility: ModerationVisibility;
  eligible: boolean;
};

export type ModerationResult = {
  reviewId: string;
  discoveryRecordId: string;
  publicationState: PublicationState;
  evidenceVersion: number;
};

const ALLOWED_EVIDENCE_MIMES = new Set<string>([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

function isAllowedEvidenceMime(value: unknown): value is AllowedEvidenceMime {
  return typeof value === 'string' && ALLOWED_EVIDENCE_MIMES.has(value);
}

function extensionForMime(mime: AllowedEvidenceMime): 'jpg' | 'png' | 'webp' | 'pdf' {
  switch (mime) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'application/pdf':
      return 'pdf';
  }
}

function isUniqueViolation(error: unknown): boolean {
  const err = error as { code?: string; cause?: { code?: string } } | null;
  return err?.code === '23505' || err?.cause?.code === '23505';
}

function hashSubmissionPayload(
  recordId: string,
  rating: number,
  content: string,
  evidenceIds: string[],
): string {
  const canonical = JSON.stringify({
    recordId,
    rating,
    content,
    evidenceIds: [...evidenceIds].sort(),
  });
  return createHash('sha256').update(canonical).digest('hex');
}

function calculateAverageRating(ratings: number[]): number | null {
  if (ratings.length === 0) return null;
  const total = ratings.reduce((sum, value) => sum + value, 0);
  return Math.round((total / ratings.length) * 100) / 100;
}

/**
 * Evaluates initial publication state separately from review submission.
 * Attachment presence never influences publication eligibility or grants verification.
 * Supporting evidence always remains private regardless of the review's publication state.
 */
export function evaluateInitialPublicationPolicy(): PublicationState {
  const configured = process.env.REVIEW_PUBLICATION_POLICY?.trim().toUpperCase();
  if (configured === 'SUBMITTED') {
    return 'SUBMITTED';
  }
  return PUBLIC_ELIGIBLE_STATE;
}

@Injectable()
export class ReviewsService {
  private readonly summaryInvalidations = new Map<string, number>();

  constructor(
    private readonly db: Database,
    private readonly catalog: DiscoveryRecordCatalog,
    private readonly storage: PrivateEvidenceStorage,
  ) {}

  getSummaryInvalidationCount(recordId: string): number {
    return this.summaryInvalidations.get(recordId) ?? 0;
  }

  private invalidateSummary(recordId: string): void {
    this.summaryInvalidations.set(recordId, (this.summaryInvalidations.get(recordId) ?? 0) + 1);
  }

  async uploadEvidence(
    principal: Principal,
    recordId: string,
    rawKind: unknown,
    file: UploadedEvidenceFile | undefined,
  ): Promise<UploadEvidenceResult> {
    this.catalog.assertAvailable(recordId);

    if (rawKind !== 'RECEIPT' && rawKind !== 'PHOTO') {
      throw new BadRequestException({
        code: 'INVALID_EVIDENCE_KIND',
        message: 'Evidence kind must be RECEIPT or PHOTO.',
      });
    }
    const kind: EvidenceKind = rawKind;

    if (!file || !Buffer.isBuffer(file.buffer)) {
      throw new BadRequestException({
        code: 'MISSING_EVIDENCE_FILE',
        message: 'An evidence file is required.',
      });
    }

    const detected = detectAndValidateEvidenceFile(file.buffer, kind);
    const privateStorageReference = await this.storage.store(file.buffer, detected.extension);

    try {
      const [created] = await this.db.orm
        .insert(reviewAttachments)
        .values({
          ownerUserId: principal.id,
          discoveryRecordId: recordId,
          kind,
          privateStorageReference,
          detectedFormat: detected.format,
          sizeBytes: file.buffer.length,
          uploadStatus: 'COMPLETED',
        })
        .returning({ id: reviewAttachments.id });

      return {
        evidenceId: created.id,
        uploadStatus: 'COMPLETE',
      };
    } catch (error) {
      await this.storage.remove(privateStorageReference);
      throw error;
    }
  }

  async submitReview(
    principal: Principal,
    recordId: string,
    rawIdempotencyKey: string | undefined,
    dto: SubmitReviewDto,
  ): Promise<SubmitReviewResult> {
    this.catalog.assertAvailable(recordId);

    const submissionKey = typeof rawIdempotencyKey === 'string' ? rawIdempotencyKey.trim() : '';
    if (!submissionKey || submissionKey.length > 255) {
      throw new BadRequestException({
        code: 'IDEMPOTENCY_KEY_REQUIRED',
        message: 'A valid Idempotency-Key header is required.',
      });
    }

    if (
      typeof dto.rating !== 'number' ||
      !Number.isInteger(dto.rating) ||
      dto.rating < 1 ||
      dto.rating > 5
    ) {
      throw new BadRequestException({
        code: 'INVALID_RATING',
        message: 'Rating must be an integer between 1 and 5.',
      });
    }

    const trimmedContent = typeof dto.content === 'string' ? dto.content.trim() : '';
    if (!trimmedContent || trimmedContent.length > 2000) {
      throw new BadRequestException({
        code: 'INVALID_REVIEW_CONTENT',
        message: 'Review content must be between 1 and 2000 characters.',
      });
    }

    const evidenceIds = dto.evidenceIds ?? [];
    if (!Array.isArray(evidenceIds) || evidenceIds.length > MAX_EVIDENCE_PER_REVIEW) {
      throw new BadRequestException({
        code: 'INVALID_EVIDENCE_LIST',
        message: `At most ${MAX_EVIDENCE_PER_REVIEW} optional evidence items can be attached.`,
      });
    }
    if (new Set(evidenceIds).size !== evidenceIds.length) {
      throw new BadRequestException({
        code: 'DUPLICATE_EVIDENCE_IDS',
        message: 'Duplicate evidence IDs are not permitted.',
      });
    }

    const payloadHash = hashSubmissionPayload(recordId, dto.rating, trimmedContent, evidenceIds);
    const initialPublicationState = evaluateInitialPublicationPolicy();

    try {
      const outcome = await this.db.ormTransaction(async (tx) => {
        // Serialize concurrent requests for the same (author, Idempotency-Key) before reading
        // or locking attachments so retries with attachments return the original reviewId.
        await tx.execute(
          sql`select pg_advisory_xact_lock(hashtext(${principal.id}), hashtext(${submissionKey}))`,
        );

        const existingRows = await tx
          .select({
            id: reviews.id,
            payloadHash: reviews.payloadHash,
            publicationState: reviews.publicationState,
          })
          .from(reviews)
          .where(
            and(eq(reviews.authorUserId, principal.id), eq(reviews.submissionKey, submissionKey)),
          )
          .for('update');

        if (existingRows.length > 0) {
          const existing = existingRows[0];
          if (existing.payloadHash !== payloadHash) {
            throw new ConflictException({
              code: 'IDEMPOTENCY_CONFLICT',
              message: 'This Idempotency-Key was already used with a different review payload.',
            });
          }
          return {
            result: {
              reviewId: existing.id,
              submissionStatus: 'SUBMITTED' as const,
              publicationState: existing.publicationState as PublicationState,
            },
            created: false,
          };
        }

        if (evidenceIds.length > 0) {
          const candidateAttachments = await tx
            .select({
              id: reviewAttachments.id,
              ownerUserId: reviewAttachments.ownerUserId,
              discoveryRecordId: reviewAttachments.discoveryRecordId,
              uploadStatus: reviewAttachments.uploadStatus,
              reviewId: reviewAttachments.reviewId,
              kind: reviewAttachments.kind,
              detectedFormat: reviewAttachments.detectedFormat,
            })
            .from(reviewAttachments)
            .where(inArray(reviewAttachments.id, evidenceIds))
            .for('update');

          const valid =
            candidateAttachments.length === evidenceIds.length &&
            candidateAttachments.every(
              (item) =>
                item.ownerUserId === principal.id &&
                item.discoveryRecordId === recordId &&
                item.uploadStatus === 'COMPLETED' &&
                item.reviewId === null &&
                (item.kind === 'RECEIPT' || item.kind === 'PHOTO') &&
                isAllowedEvidenceMime(item.detectedFormat),
            );

          if (!valid) {
            throw new BadRequestException({
              code: 'INVALID_EVIDENCE_ATTACHMENT',
              message:
                'One or more optional evidence items are invalid, unfinished, or unavailable for this review.',
            });
          }
        }

        const [created] = await tx
          .insert(reviews)
          .values({
            discoveryRecordId: recordId,
            authorUserId: principal.id,
            rating: dto.rating,
            content: trimmedContent,
            publicationState: initialPublicationState,
            evidenceVersion: 1,
            submissionKey,
            payloadHash,
          })
          .returning({
            id: reviews.id,
            publicationState: reviews.publicationState,
          });

        if (evidenceIds.length > 0) {
          const linked = await tx
            .update(reviewAttachments)
            .set({ reviewId: created.id })
            .where(
              and(
                inArray(reviewAttachments.id, evidenceIds),
                eq(reviewAttachments.ownerUserId, principal.id),
                eq(reviewAttachments.discoveryRecordId, recordId),
                eq(reviewAttachments.uploadStatus, 'COMPLETED'),
                isNull(reviewAttachments.reviewId),
              ),
            )
            .returning({ id: reviewAttachments.id });

          if (linked.length !== evidenceIds.length) {
            throw new ConflictException({
              code: 'EVIDENCE_LINK_CONFLICT',
              message: 'Could not link optional evidence to the review.',
            });
          }
        }

        return {
          result: {
            reviewId: created.id,
            submissionStatus: 'SUBMITTED' as const,
            publicationState: created.publicationState as PublicationState,
          },
          created: true,
        };
      });

      if (outcome.created && outcome.result.publicationState === PUBLIC_ELIGIBLE_STATE) {
        this.invalidateSummary(recordId);
      }
      return outcome.result;
    } catch (error) {
      if (isUniqueViolation(error)) {
        const existingRows = await this.db.orm
          .select({
            id: reviews.id,
            payloadHash: reviews.payloadHash,
            publicationState: reviews.publicationState,
          })
          .from(reviews)
          .where(
            and(eq(reviews.authorUserId, principal.id), eq(reviews.submissionKey, submissionKey)),
          );

        if (existingRows.length > 0) {
          const existing = existingRows[0];
          if (existing.payloadHash !== payloadHash) {
            throw new ConflictException({
              code: 'IDEMPOTENCY_CONFLICT',
              message: 'This Idempotency-Key was already used with a different review payload.',
            });
          }
          return {
            reviewId: existing.id,
            submissionStatus: 'SUBMITTED',
            publicationState: existing.publicationState as PublicationState,
          };
        }
      }
      throw error;
    }
  }

  async listPublicReviews(recordId: string): Promise<PublicReviewPage> {
    this.catalog.assertAvailable(recordId);

    const rows = await this.db.orm
      .select({
        id: reviews.id,
        rating: reviews.rating,
        content: reviews.content,
        submittedAt: reviews.submittedAt,
      })
      .from(reviews)
      .where(
        and(
          eq(reviews.discoveryRecordId, recordId),
          eq(reviews.publicationState, PUBLIC_ELIGIBLE_STATE),
        ),
      )
      .orderBy(desc(reviews.submittedAt), desc(reviews.id));

    // Strictly expose only public review text, rating, and submittedAt; never expose attachments.
    const publicReviews: PublicReviewItem[] = rows.map((row) => ({
      id: row.id,
      rating: row.rating,
      content: row.content,
      submittedAt: new Date(row.submittedAt).toISOString(),
    }));

    return {
      reviews: publicReviews,
      count: publicReviews.length,
      averageRating: calculateAverageRating(publicReviews.map((item) => item.rating)),
    };
  }

  async getPrivateEvidence(
    principal: Principal,
    recordId: string,
    evidenceId: string,
  ): Promise<{ buffer: Buffer; contentType: string; filename: string }> {
    this.catalog.assertAvailable(recordId);

    const rows = await this.db.orm
      .select({
        id: reviewAttachments.id,
        ownerUserId: reviewAttachments.ownerUserId,
        privateStorageReference: reviewAttachments.privateStorageReference,
        detectedFormat: reviewAttachments.detectedFormat,
      })
      .from(reviewAttachments)
      .where(
        and(
          eq(reviewAttachments.id, evidenceId),
          eq(reviewAttachments.discoveryRecordId, recordId),
        ),
      );

    const attachment = rows[0];
    if (!attachment || !isAllowedEvidenceMime(attachment.detectedFormat)) {
      throw new NotFoundException({
        code: 'EVIDENCE_NOT_FOUND',
        message: 'Evidence not found.',
      });
    }

    if (attachment.ownerUserId !== principal.id && principal.role !== 'ADMIN') {
      throw new NotFoundException({
        code: 'EVIDENCE_NOT_FOUND',
        message: 'Evidence not found.',
      });
    }

    const contentType = attachment.detectedFormat;
    const buffer = await this.storage.read(attachment.privateStorageReference);
    const extension = extensionForMime(contentType);
    return {
      buffer,
      contentType,
      filename: `evidence-${attachment.id}.${extension}`,
    };
  }

  /**
   * Locks a review row inside an existing PostgreSQL transaction for WBS 3.9 moderation.
   */
  async lockForModeration(
    client: PoolClient,
    reviewId: string,
  ): Promise<ReviewModerationTarget | null> {
    const { rows } = await client.query<{
      id: string;
      discovery_record_id: string;
      publication_state: string;
      evidence_version: number;
    }>(
      `select id, discovery_record_id, publication_state, evidence_version
       from reviews
       where id = $1
       for update`,
      [reviewId],
    );
    if (rows.length === 0) return null;
    const row = rows[0];
    const eligible =
      row.publication_state === PUBLIC_ELIGIBLE_STATE || row.publication_state === 'HIDDEN';
    return {
      id: row.id,
      discoveryRecordId: row.discovery_record_id,
      version: row.evidence_version,
      visibility: row.publication_state === 'HIDDEN' ? 'HIDDEN' : 'VISIBLE',
      eligible,
    };
  }

  /**
   * Applies a version-checked visibility transition for WBS 3.9 moderation inside the caller's transaction.
   */
  async applyModerationVisibility(
    client: PoolClient,
    target: { id: string; version: number; discoveryRecordId?: string },
    visibility: ModerationVisibility,
  ): Promise<number> {
    const nextState: PublicationState = visibility === 'HIDDEN' ? 'HIDDEN' : PUBLIC_ELIGIBLE_STATE;
    const { rows } = await client.query<{
      discovery_record_id: string;
      evidence_version: number;
    }>(
      `update reviews
       set publication_state = $1,
           evidence_version = evidence_version + 1
       where id = $2 and evidence_version = $3
       returning discovery_record_id, evidence_version`,
      [nextState, target.id, target.version],
    );
    if (rows.length === 0) {
      throw new ConflictException({
        code: 'STALE_MODERATION_VERSION',
        message: 'The review has changed. Refresh it before deciding.',
      });
    }
    this.invalidateSummary(rows[0].discovery_record_id);
    return rows[0].evidence_version;
  }

  /**
   * Version-checked hide/restore transition coordinated with WBS 3.9 moderation rules.
   */
  async moderateVisibility(
    principal: Principal,
    reviewId: string,
    decision: { action: ModerationAction; expectedVersion: number; reason: string },
  ): Promise<ModerationResult> {
    if (principal.role !== 'ADMIN') {
      throw new ForbiddenException({
        code: 'ADMIN_REQUIRED',
        message: 'Only administrators can moderate reviews.',
      });
    }

    const reason = typeof decision.reason === 'string' ? decision.reason.trim() : '';
    if (
      !reason ||
      !Number.isSafeInteger(decision.expectedVersion) ||
      decision.expectedVersion < 1 ||
      (decision.action !== 'HIDE' && decision.action !== 'RESTORE')
    ) {
      throw new BadRequestException({
        code: 'INVALID_MODERATION_DECISION',
        message: 'Use a valid action, current version, and reason.',
      });
    }

    const nextVisibility: ModerationVisibility = decision.action === 'HIDE' ? 'HIDDEN' : 'VISIBLE';
    const nextPublicationState: PublicationState =
      nextVisibility === 'HIDDEN' ? 'HIDDEN' : PUBLIC_ELIGIBLE_STATE;

    return this.db.transaction(async (client) => {
      const target = await this.lockForModeration(client, reviewId);
      if (!target) {
        throw new NotFoundException({
          code: 'REVIEW_NOT_FOUND',
          message: 'Review not found.',
        });
      }
      if (target.version !== decision.expectedVersion) {
        throw new ConflictException({
          code: 'STALE_MODERATION_VERSION',
          message: 'The review has changed. Refresh it before deciding.',
        });
      }
      if (!target.eligible || target.visibility === nextVisibility) {
        throw new ConflictException({
          code: 'INVALID_MODERATION_TRANSITION',
          message: 'The review is not eligible for this moderation transition.',
        });
      }

      const nextVersion = await this.applyModerationVisibility(client, target, nextVisibility);
      return {
        reviewId: target.id,
        discoveryRecordId: target.discoveryRecordId,
        publicationState: nextPublicationState,
        evidenceVersion: nextVersion,
      };
    });
  }

  async removeReview(principal: Principal, reviewId: string): Promise<ModerationResult> {
    const updated = await this.db.ormTransaction(async (tx) => {
      const existing = await tx
        .select({
          id: reviews.id,
          authorUserId: reviews.authorUserId,
          discoveryRecordId: reviews.discoveryRecordId,
        })
        .from(reviews)
        .where(eq(reviews.id, reviewId))
        .for('update');

      if (existing.length === 0) {
        throw new NotFoundException({
          code: 'REVIEW_NOT_FOUND',
          message: 'Review not found.',
        });
      }

      if (existing[0].authorUserId !== principal.id && principal.role !== 'ADMIN') {
        throw new ForbiddenException({
          code: 'FORBIDDEN',
          message: 'Only the review author or an administrator can remove this review.',
        });
      }

      const [next] = await tx
        .update(reviews)
        .set({
          publicationState: 'REMOVED',
          evidenceVersion: sql`${reviews.evidenceVersion} + 1`,
        })
        .where(eq(reviews.id, reviewId))
        .returning({
          id: reviews.id,
          discoveryRecordId: reviews.discoveryRecordId,
          publicationState: reviews.publicationState,
          evidenceVersion: reviews.evidenceVersion,
        });

      return next;
    });

    this.invalidateSummary(updated.discoveryRecordId);
    return {
      reviewId: updated.id,
      discoveryRecordId: updated.discoveryRecordId,
      publicationState: updated.publicationState as PublicationState,
      evidenceVersion: updated.evidenceVersion,
    };
  }

  /**
   * Produces a single consistent REPEATABLE READ snapshot of eligible public review text
   * and dates for AI summary consumers (US021), strictly excluding private evidence.
   */
  async getPublicSummaryInputs(recordId: string): Promise<{
    recordId: string;
    evidenceVersion: number;
    excerpts: Array<{ id: string; rating: number; content: string; submittedAt: string }>;
  }> {
    this.catalog.assertAvailable(recordId);

    return this.db.transaction(async (client) => {
      await client.query('set transaction isolation level repeatable read read only');

      const versionRes = await client.query<{ total_version: number }>(
        `select coalesce(sum(evidence_version), 0)::int as total_version
         from reviews
         where discovery_record_id = $1`,
        [recordId],
      );

      const reviewsRes = await client.query<{
        id: string;
        rating: number;
        content: string;
        submitted_at: string | Date;
      }>(
        `select id, rating, content, submitted_at
         from reviews
         where discovery_record_id = $1 and publication_state = $2
         order by submitted_at desc, id desc`,
        [recordId, PUBLIC_ELIGIBLE_STATE],
      );

      return {
        recordId,
        evidenceVersion: versionRes.rows[0]?.total_version ?? 0,
        excerpts: reviewsRes.rows.map((row) => ({
          id: row.id,
          rating: row.rating,
          content: row.content,
          submittedAt: new Date(row.submitted_at).toISOString(),
        })),
      };
    });
  }
}
