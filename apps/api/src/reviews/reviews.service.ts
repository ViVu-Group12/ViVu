import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { Principal } from '../auth.js';
import { Database } from '../database.js';
import { reviewAttachments, reviews } from '../db/index.js';
import { DiscoveryRecordCatalog } from './discovery-records.js';
import { SubmitReviewDto } from './dto.js';
import {
  MAX_EVIDENCE_PER_REVIEW,
  PrivateEvidenceStorage,
  detectAndValidateEvidenceFile,
  isAllowedImageMime,
} from './evidence-storage.js';

export const PUBLIC_ELIGIBLE_STATE = 'PUBLISHED' as const;
export type PublicationState = 'PUBLISHED' | 'SUBMITTED' | 'HIDDEN' | 'REJECTED' | 'REMOVED';
export type EvidenceKind = 'PHOTO';

export type UploadedEvidenceFile = {
  buffer: Buffer;
  originalname?: string;
  mimetype?: string;
  size?: number;
};

export type PublicReviewPhoto = {
  id: string;
  url: string;
};

export type PublicReviewItem = {
  id: string;
  rating: number;
  content: string;
  submittedAt: string;
  photos: PublicReviewPhoto[];
};

export type PublicReviewPage = {
  reviews: PublicReviewItem[];
  count: number;
  averageRating: number | null;
};

export type SubmitReviewResult = {
  reviewId: string;
  submissionStatus: 'SUBMITTED';
  publicationState: string;
};

export type UploadEvidenceResult = {
  evidenceId: string;
  uploadStatus: 'COMPLETE';
};

export type ModerationResult = {
  reviewId: string;
  discoveryRecordId: string;
  publicationState: string;
  evidenceVersion: number;
};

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

    const normalizedKind =
      rawKind === undefined || rawKind === null || rawKind === '' ? 'PHOTO' : rawKind;
    if (normalizedKind !== 'PHOTO') {
      throw new BadRequestException({
        code: 'ONLY_PICTURES_ALLOWED',
        message: 'Only picture uploads (PHOTO) are allowed.',
      });
    }
    const kind: EvidenceKind = 'PHOTO';

    if (!file || !Buffer.isBuffer(file.buffer)) {
      throw new BadRequestException({
        code: 'MISSING_EVIDENCE_FILE',
        message: 'A picture file is required.',
      });
    }

    const detected = detectAndValidateEvidenceFile(file.buffer);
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
        message: `At most ${MAX_EVIDENCE_PER_REVIEW} optional pictures can be attached.`,
      });
    }
    if (new Set(evidenceIds).size !== evidenceIds.length) {
      throw new BadRequestException({
        code: 'DUPLICATE_EVIDENCE_IDS',
        message: 'Duplicate picture IDs are not permitted.',
      });
    }

    const payloadHash = hashSubmissionPayload(recordId, dto.rating, trimmedContent, evidenceIds);

    try {
      const outcome = await this.db.ormTransaction(async (tx) => {
        const existingRows = await tx
          .select({
            id: reviews.id,
            payloadHash: reviews.payloadHash,
            publicationState: reviews.publicationState,
          })
          .from(reviews)
          .where(
            and(
              eq(reviews.authorUserId, principal.id),
              eq(reviews.submissionKey, submissionKey),
            ),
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
              publicationState: existing.publicationState,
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
                item.kind === 'PHOTO' &&
                isAllowedImageMime(item.detectedFormat),
            );

          if (!valid) {
            throw new BadRequestException({
              code: 'INVALID_EVIDENCE_ATTACHMENT',
              message:
                'One or more attached pictures are invalid, unfinished, or unavailable for this review.',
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
            publicationState: PUBLIC_ELIGIBLE_STATE,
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
                eq(reviewAttachments.kind, 'PHOTO'),
                isNull(reviewAttachments.reviewId),
              ),
            )
            .returning({ id: reviewAttachments.id });

          if (linked.length !== evidenceIds.length) {
            throw new ConflictException({
              code: 'EVIDENCE_LINK_CONFLICT',
              message: 'Could not link optional picture to the review.',
            });
          }
        }

        return {
          result: {
            reviewId: created.id,
            submissionStatus: 'SUBMITTED' as const,
            publicationState: created.publicationState,
          },
          created: true,
        };
      });

      if (outcome.created) {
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
            and(
              eq(reviews.authorUserId, principal.id),
              eq(reviews.submissionKey, submissionKey),
            ),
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
            publicationState: existing.publicationState,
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

    const reviewIds = rows.map((row) => row.id);
    const photosByReviewId = new Map<string, PublicReviewPhoto[]>();

    if (reviewIds.length > 0) {
      const attachments = await this.db.orm
        .select({
          id: reviewAttachments.id,
          reviewId: reviewAttachments.reviewId,
          detectedFormat: reviewAttachments.detectedFormat,
        })
        .from(reviewAttachments)
        .where(
          and(
            inArray(reviewAttachments.reviewId, reviewIds),
            eq(reviewAttachments.discoveryRecordId, recordId),
            eq(reviewAttachments.uploadStatus, 'COMPLETED'),
            eq(reviewAttachments.kind, 'PHOTO'),
          ),
        )
        .orderBy(asc(reviewAttachments.createdAt), asc(reviewAttachments.id));

      for (const att of attachments) {
        if (!att.reviewId || !isAllowedImageMime(att.detectedFormat)) continue;
        const list = photosByReviewId.get(att.reviewId) ?? [];
        list.push({
          id: att.id,
          url: `/api/discovery/${encodeURIComponent(recordId)}/reviews/${encodeURIComponent(att.reviewId)}/photos/${encodeURIComponent(att.id)}`,
        });
        photosByReviewId.set(att.reviewId, list);
      }
    }

    const publicReviews: PublicReviewItem[] = rows.map((row) => ({
      id: row.id,
      rating: row.rating,
      content: row.content,
      submittedAt: new Date(row.submittedAt).toISOString(),
      photos: photosByReviewId.get(row.id) ?? [],
    }));

    return {
      reviews: publicReviews,
      count: publicReviews.length,
      averageRating: calculateAverageRating(publicReviews.map((item) => item.rating)),
    };
  }

  async getPublicReviewPhoto(
    recordId: string,
    reviewId: string,
    photoId: string,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    this.catalog.assertAvailable(recordId);

    const rows = await this.db.orm
      .select({
        id: reviewAttachments.id,
        privateStorageReference: reviewAttachments.privateStorageReference,
        detectedFormat: reviewAttachments.detectedFormat,
      })
      .from(reviewAttachments)
      .innerJoin(reviews, eq(reviews.id, reviewAttachments.reviewId))
      .where(
        and(
          eq(reviewAttachments.id, photoId),
          eq(reviewAttachments.reviewId, reviewId),
          eq(reviewAttachments.discoveryRecordId, recordId),
          eq(reviewAttachments.uploadStatus, 'COMPLETED'),
          eq(reviewAttachments.kind, 'PHOTO'),
          eq(reviews.discoveryRecordId, recordId),
          eq(reviews.publicationState, PUBLIC_ELIGIBLE_STATE),
        ),
      );

    if (rows.length === 0 || !isAllowedImageMime(rows[0].detectedFormat)) {
      throw new NotFoundException({
        code: 'PHOTO_NOT_FOUND',
        message: 'Review photo not found.',
      });
    }

    const buffer = await this.storage.read(rows[0].privateStorageReference);
    return {
      buffer,
      contentType: rows[0].detectedFormat,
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
    if (!attachment || !isAllowedImageMime(attachment.detectedFormat)) {
      throw new NotFoundException({
        code: 'EVIDENCE_NOT_FOUND',
        message: 'Picture not found.',
      });
    }

    if (attachment.ownerUserId !== principal.id && principal.role !== 'ADMIN') {
      throw new NotFoundException({
        code: 'EVIDENCE_NOT_FOUND',
        message: 'Picture not found.',
      });
    }

    const contentType = attachment.detectedFormat;
    const buffer = await this.storage.read(attachment.privateStorageReference);
    const extension =
      contentType === 'image/jpeg' ? 'jpg' : contentType === 'image/png' ? 'png' : 'webp';
    return {
      buffer,
      contentType,
      filename: `photo-${attachment.id}.${extension}`,
    };
  }

  async hideReview(principal: Principal, reviewId: string): Promise<ModerationResult> {
    if (principal.role !== 'ADMIN') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Only administrators can hide reviews.',
      });
    }

    const updated = await this.db.ormTransaction(async (tx) => {
      const existing = await tx
        .select({
          id: reviews.id,
          discoveryRecordId: reviews.discoveryRecordId,
          publicationState: reviews.publicationState,
          evidenceVersion: reviews.evidenceVersion,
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

      const [next] = await tx
        .update(reviews)
        .set({
          publicationState: 'HIDDEN',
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
      publicationState: updated.publicationState,
      evidenceVersion: updated.evidenceVersion,
    };
  }

  async restoreReview(principal: Principal, reviewId: string): Promise<ModerationResult> {
    if (principal.role !== 'ADMIN') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Only administrators can restore reviews.',
      });
    }

    const updated = await this.db.ormTransaction(async (tx) => {
      const existing = await tx
        .select({
          id: reviews.id,
          discoveryRecordId: reviews.discoveryRecordId,
          publicationState: reviews.publicationState,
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

      if (existing[0].publicationState === 'REMOVED' || existing[0].publicationState === 'REJECTED') {
        throw new ConflictException({
          code: 'REVIEW_NOT_RESTORABLE',
          message: 'Removed or rejected reviews cannot be restored.',
        });
      }

      const [next] = await tx
        .update(reviews)
        .set({
          publicationState: PUBLIC_ELIGIBLE_STATE,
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
      publicationState: updated.publicationState,
      evidenceVersion: updated.evidenceVersion,
    };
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
      publicationState: updated.publicationState,
      evidenceVersion: updated.evidenceVersion,
    };
  }

  /**
   * Produces authorized public review text inputs for AI summary consumers (US021),
   * strictly excluding binary uploads and non-public reviews.
   */
  async getPublicSummaryInputs(recordId: string): Promise<{
    recordId: string;
    evidenceVersion: number;
    excerpts: Array<{ id: string; rating: number; content: string }>;
  }> {
    this.catalog.assertAvailable(recordId);

    const [versionRow] = await this.db.orm
      .select({
        totalVersion: sql<number>`coalesce(sum(${reviews.evidenceVersion}), 0)::int`,
      })
      .from(reviews)
      .where(eq(reviews.discoveryRecordId, recordId));

    const publicRows = await this.db.orm
      .select({
        id: reviews.id,
        rating: reviews.rating,
        content: reviews.content,
      })
      .from(reviews)
      .where(
        and(
          eq(reviews.discoveryRecordId, recordId),
          eq(reviews.publicationState, PUBLIC_ELIGIBLE_STATE),
        ),
      )
      .orderBy(desc(reviews.submittedAt), desc(reviews.id));

    return {
      recordId,
      evidenceVersion: versionRow?.totalVersion ?? 0,
      excerpts: publicRows,
    };
  }
}
