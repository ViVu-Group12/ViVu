import { createHash } from 'node:crypto';
import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';

export const PUBLIC_REVIEW_SOURCE = Symbol('PUBLIC_REVIEW_SOURCE');
export const REVIEW_SUMMARY_MODEL = Symbol('REVIEW_SUMMARY_MODEL');

const sections = ['overview', 'pros', 'cons', 'notableDetails'] as const;
const aspects = [
  'FOOD',
  'HYGIENE',
  'ALLERGENS',
  'FOODBORNE_ILLNESS',
  'SAFETY',
  'FRAUD',
  'ACCESSIBILITY',
  'SERVICE',
  'SERVICE_RECOVERY',
  'LOCATION',
  'VALUE',
  'FACILITIES',
  'DISTINCTIVE_EXPERIENCE',
  'OTHER',
] as const;
const polarities = ['POSITIVE', 'NEGATIVE', 'MIXED'] as const;
const maximumReviews = 24;
const maximumReviewLength = 2000;
const maximumClaims = 8;
const cacheTtlMs = 5 * 60 * 1000;
const maximumCacheEntries = 64;
export const sentences = new Intl.Segmenter('en', { granularity: 'sentence' });

type Section = (typeof sections)[number];
type Aspect = (typeof aspects)[number];
type Polarity = (typeof polarities)[number];

export type PublicReviewEvidence = {
  id: string;
  content: string;
  submittedAt: string | null;
};

export interface PublicReviewSource {
  // Read the public record, eligible review text and review-set version from one snapshot.
  // Return null for an unavailable record. Never include attachments in this read.
  load(recordId: string): Promise<{
    version: string;
    reviews: readonly PublicReviewEvidence[];
  } | null>;
}

export class SummaryProviderError extends Error {
  constructor(
    readonly reason: 'configuration' | 'incomplete' | 'http',
    readonly status?: number,
  ) {
    super('Summary provider unavailable.');
  }
}

export interface ReviewSummaryModel {
  supports(claims: Claim[]): Promise<boolean[]>;
  generate(reviews: readonly Pick<PublicReviewEvidence, 'id' | 'content'>[]): Promise<unknown>;
}

export const reviewSummaryModelSchema = {
  type: 'object',
  additionalProperties: false,
  properties: Object.fromEntries(
    sections.map((section) => [
      section,
      {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            text: { type: 'string' },
            aspect: { type: 'string', enum: aspects },
            polarity: { type: 'string', enum: polarities },
            evidence: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                properties: {
                  reviewId: { type: 'string' },
                  first: { type: 'integer' },
                  last: { type: 'integer' },
                },
                required: ['reviewId', 'first', 'last'],
              },
            },
          },
          required: ['text', 'aspect', 'polarity', 'evidence'],
        },
      },
    ]),
  ),
  required: sections,
};

type Claim = {
  text: string;
  aspect: Aspect;
  polarity: Polarity;
  sourceReviewIds: string[];
  sourceReferences: { reviewId: string; excerpt: string; reviewDate: string | null }[];
};

type Summary = Record<Section, Claim[]> & {
  recordId: string;
  status: 'AVAILABLE' | 'NO_REVIEWS' | 'UNAVAILABLE';
  analyzedDistinctReviews: number;
  coverageDescription: string;
  evidenceVersion: string;
  generatedAt: string | null;
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isEnum<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && values.some((item) => item === value);
}

function includesWholeSentences(text: string, quote: string) {
  if (quote.length === 0 || quote.trim() !== quote) return false;
  const segments = [...sentences.segment(text)];
  const starts = new Set(
    segments.map(({ index, segment }) => index + segment.length - segment.trimStart().length),
  );
  const ends = new Set(segments.map(({ index, segment }) => index + segment.trimEnd().length));
  for (let offset = text.indexOf(quote); offset !== -1; offset = text.indexOf(quote, offset + 1)) {
    if (starts.has(offset) && ends.has(offset + quote.length)) return true;
  }
  return false;
}

function validateClaims(raw: unknown, reviews: readonly PublicReviewEvidence[]) {
  if (!isObject(raw) || Object.keys(raw).length !== sections.length) {
    throw new Error('Invalid summary sections.');
  }
  const byId = new Map(reviews.map((review) => [review.id, review]));
  const result: Record<Section, Claim[]> = { overview: [], pros: [], cons: [], notableDetails: [] };
  for (const section of sections) {
    const claims = raw[section];
    if (!Array.isArray(claims) || claims.length > maximumClaims) {
      throw new Error('Invalid claim count.');
    }
    for (const claim of claims) {
      if (
        !isObject(claim) ||
        Object.keys(claim).length !== 4 ||
        typeof claim.text !== 'string' ||
        !claim.text.trim() ||
        claim.text.length > 350 ||
        /[\p{Cc}\p{Cf}]|https?:\/\//iu.test(claim.text) ||
        !isEnum(aspects, claim.aspect) ||
        !isEnum(polarities, claim.polarity) ||
        (section === 'pros' && claim.polarity !== 'POSITIVE') ||
        (section === 'cons' && claim.polarity !== 'NEGATIVE') ||
        !Array.isArray(claim.evidence) ||
        claim.evidence.length < 1 ||
        claim.evidence.length > 4
      )
        throw new Error('Invalid claim.');
      const cited = new Set<string>();
      const reports: string[] = [];
      // Internal labels are local to one model request. Never display them as reviewer names.
      const useExactQuote = section === 'notableDetails' || /\bR\d+\b/iu.test(claim.text);
      const sourceReferences = claim.evidence.map((reference: unknown) => {
        if (
          !isObject(reference) ||
          Object.keys(reference).length !== 2 ||
          typeof reference.reviewId !== 'string' ||
          typeof reference.quote !== 'string'
        )
          throw new Error('Invalid review reference.');
        const review = byId.get(reference.reviewId);
        if (
          !review ||
          cited.has(review.id) ||
          !includesWholeSentences(review.content, reference.quote)
        ) {
          throw new Error('Unverifiable review reference.');
        }
        cited.add(review.id);
        if (useExactQuote) reports.push('A reviewer reported "' + reference.quote + '"');
        return { reviewId: review.id, excerpt: review.content, reviewDate: review.submittedAt };
      });
      result[section].push({
        text: reports.length ? reports.join(' ') : claim.text.trim(),
        aspect: claim.aspect,
        polarity: claim.polarity,
        sourceReviewIds: [...cited],
        sourceReferences,
      });
    }
  }
  if (sections.every((section) => result[section].length === 0)) {
    throw new Error('Empty model summary.');
  }
  return result;
}

@Injectable()
export class ReviewSummaryService {
  private readonly logger = new Logger(ReviewSummaryService.name);
  private readonly cache = new Map<string, { expiresAt: number; summary: Summary }>();
  private readonly pending = new Map<string, Promise<Summary>>();

  constructor(
    @Inject(PUBLIC_REVIEW_SOURCE) private readonly source: PublicReviewSource,
    @Inject(REVIEW_SUMMARY_MODEL) private readonly model: ReviewSummaryModel,
  ) {}

  async get(recordId: string): Promise<Summary> {
    const snapshot = await this.read(recordId);
    const key = JSON.stringify([recordId, snapshot.version]);
    if (snapshot.reviews.length === 0) return this.empty(recordId, snapshot.version, 'NO_REVIEWS');

    const cached = this.cache.get(key);
    let summary = cached && cached.expiresAt > Date.now() ? cached.summary : undefined;
    if (!summary) {
      let work = this.pending.get(key);
      if (!work) {
        if (this.pending.size >= maximumCacheEntries) {
          this.logger.warn({ event: 'review_summary_busy', pending: this.pending.size });
          return this.empty(recordId, snapshot.version, 'UNAVAILABLE');
        }
        work = this.generate(recordId, snapshot);
        this.pending.set(key, work);
        const release = () => this.pending.delete(key);
        void work.then(release, release);
      }
      summary = await work;
    }

    const current = await this.read(recordId);
    if (current.version !== snapshot.version) {
      this.cache.delete(key);
      return this.empty(
        recordId,
        current.version,
        current.reviews.length ? 'UNAVAILABLE' : 'NO_REVIEWS',
      );
    }
    if (summary.status === 'AVAILABLE' && (!cached || cached.summary !== summary)) {
      this.cache.delete(key);
      this.cache.set(key, { summary, expiresAt: Date.now() + cacheTtlMs });
      const oldest = this.cache.keys().next().value;
      if (this.cache.size > maximumCacheEntries && oldest !== undefined) this.cache.delete(oldest);
    }
    return summary;
  }

  private async read(recordId: string) {
    const snapshot = await this.source.load(recordId);
    if (!snapshot) {
      throw new NotFoundException({
        code: 'DISCOVERY_RECORD_NOT_FOUND',
        message: 'Discovery record is not available.',
      });
    }
    const byId = new Map<string, PublicReviewEvidence>();
    let conflicting = false;
    for (const row of snapshot.reviews) {
      const review = { id: row.id, content: row.content, submittedAt: row.submittedAt };
      const previous = byId.get(review.id);
      if (
        previous &&
        (previous.content !== review.content || previous.submittedAt !== review.submittedAt)
      ) {
        conflicting = true;
      }
      byId.set(review.id, review);
    }
    const reviews = [...byId.values()].sort(
      (a, b) =>
        (b.submittedAt ?? '').localeCompare(a.submittedAt ?? '') || a.id.localeCompare(b.id),
    );
    const version = createHash('sha256')
      .update(JSON.stringify([snapshot.version, conflicting, reviews]))
      .digest('hex');
    return { version, reviews, conflicting };
  }

  private async generate(
    recordId: string,
    snapshot: Awaited<ReturnType<ReviewSummaryService['read']>>,
  ) {
    const reviews = snapshot.reviews
      .filter(({ content }) => content.trim() && content.length <= maximumReviewLength)
      .slice(0, maximumReviews);
    let stage = 'input';
    try {
      if (snapshot.conflicting || reviews.length === 0)
        throw new Error('No consistent model inputs.');
      stage = 'generation';
      const raw = await this.model.generate(reviews.map(({ id, content }) => ({ id, content })));
      stage = 'validation';
      const claims = validateClaims(raw, reviews);
      stage = 'grounding';
      const all = sections.flatMap((section) => claims[section]);
      const supported = await this.model.supports(all);
      if (supported.length !== all.length || !supported.includes(true))
        throw new Error('Unsupported summary.');
      const verified = new Set(all.filter((_, index) => supported[index] === true));
      for (const section of sections)
        claims[section] = claims[section].filter((claim) => verified.has(claim));
      return {
        ...claims,
        status: 'AVAILABLE' as const,
        recordId,
        evidenceVersion: snapshot.version,
        generatedAt: new Date().toISOString(),
        analyzedDistinctReviews: reviews.length,
        coverageDescription:
          'Analyzed ' +
          reviews.length +
          ' of ' +
          snapshot.reviews.length +
          ' eligible reviews.' +
          (reviews.length < snapshot.reviews.length
            ? ' Some reviews were outside the input limits.'
            : ''),
      };
    } catch (error) {
      this.logger.warn({
        event: 'review_summary_failed',
        stage,
        validation: stage === 'validation' && error instanceof Error ? error.message : undefined,
        reason:
          error instanceof SummaryProviderError
            ? error.reason
            : error instanceof Error && error.name === 'TimeoutError'
              ? 'timeout'
              : 'rejected',
        status: error instanceof SummaryProviderError ? error.status : undefined,
      });
      return this.empty(recordId, snapshot.version, 'UNAVAILABLE');
    }
  }

  private empty(
    recordId: string,
    evidenceVersion: string,
    status: 'NO_REVIEWS' | 'UNAVAILABLE',
  ): Summary {
    return {
      recordId,
      evidenceVersion,
      status,
      generatedAt: null,
      analyzedDistinctReviews: 0,
      coverageDescription:
        status === 'NO_REVIEWS'
          ? 'No eligible reviews.'
          : 'Summary unavailable. See original reviews.',
      overview: [],
      pros: [],
      cons: [],
      notableDetails: [],
    };
  }
}
