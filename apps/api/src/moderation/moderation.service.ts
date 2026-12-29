import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import type { PoolClient } from 'pg';
import { safeWebsite } from '../discovery/discovery-validation.js';
import { Database } from '../database.js';
import type { Principal } from '../auth.js';
import { ModerationPersistence } from './moderation.persistence.js';

export const MAX_MODERATION_REASON_LENGTH = 1000;
export const LISTING_MODERATION_STORE = Symbol('LISTING_MODERATION_STORE');
export const REVIEW_MODERATION_STORE = Symbol('REVIEW_MODERATION_STORE');

export type ModerationTargetType = 'LISTING' | 'REVIEW';
export type ModerationAction = 'HIDE' | 'RESTORE';
export type Visibility = 'VISIBLE' | 'HIDDEN';

export type Decision = {
  expectedVersion: number;
  action: ModerationAction;
  reason: string;
};

export type ModerationTarget = {
  id: string;
  recordId: string | null;
  version: number;
  visibility: Visibility;
  // Publication rules excluding the visibility flag, evaluated while required rows are locked.
  eligible: boolean;
};

type PageRequest = { page: number; pageSize: number };
export type ListingStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ARCHIVED';
export type ListingPageRequest = PageRequest & { status?: ListingStatus; visibility?: Visibility };
export type ReviewPageRequest = PageRequest & { status?: Visibility };

type ReviewItem = Pick<ModerationTarget, 'id' | 'version' | 'visibility'> & {
  recordId: string;
  rating: number;
  content: string;
};

export type ListingItem = Pick<ModerationTarget, 'id' | 'version' | 'visibility'> & {
  providerProfileId: string;
  providerProfileStatus: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED';
  discoveryRecordId: string | null;
  name: string;
  kind: 'RESTAURANT' | 'HOTEL';
  region: string;
  address: string;
  description: string;
  websiteUrl: string | null;
  phone: string | null;
  status: 'DRAFT' | ListingStatus;
  lastDecisionReason: string | null;
  updatedAt: string;
  menuItems?: { name: string; priceVnd: number }[];
  indicativeNightlyPriceVnd?: number;
  photoUrls?: string[];
};

interface ModerationStore<Request extends PageRequest, Item> {
  // Apply filtering before counting and paging, with a stable sort and one read snapshot.
  list(client: PoolClient, request: Request): Promise<{ items: Item[]; total: number }>;
  // Listing implementations lock the current parent profile before the listing.
  lock(client: PoolClient, id: string): Promise<ModerationTarget | null>;
  // Advance the target version and keep domain eligibility consistent using this client.
  apply(client: PoolClient, target: ModerationTarget, visibility: Visibility): Promise<number>;
}

export type ListingModerationStore = ModerationStore<ListingPageRequest, ListingItem>;
export type ReviewModerationStore = ModerationStore<ReviewPageRequest, ReviewItem>;

function requireAdmin(principal: Principal) {
  if (principal.role !== 'ADMIN') {
    throw new ForbiddenException({
      code: 'ADMIN_REQUIRED',
      message: 'Only administrators can moderate content.',
    });
  }
}

@Injectable()
export class ModerationService {
  constructor(
    private readonly db: Database,
    private readonly persistence: ModerationPersistence,
    @Inject(LISTING_MODERATION_STORE) private readonly listings: ListingModerationStore,
    @Inject(REVIEW_MODERATION_STORE) private readonly reviews: ReviewModerationStore,
  ) {}

  async listReviews(principal: Principal, request: ReviewPageRequest) {
    requireAdmin(principal);
    const { items, total } = await this.db.transaction(async (client) => {
      await client.query('set transaction isolation level repeatable read read only');
      return this.reviews.list(client, request);
    });
    return {
      page: request.page,
      total,
      items: items.map(({ id, recordId, rating, content, visibility, version }) => ({
        id,
        recordId,
        rating,
        content,
        visibility,
        version,
      })),
    };
  }

  async listListings(principal: Principal, request: ListingPageRequest) {
    requireAdmin(principal);
    const { items, total } = await this.db.transaction(async (client) => {
      await client.query('set transaction isolation level repeatable read read only');
      return this.listings.list(client, request);
    });
    return {
      page: request.page,
      total,
      items: items.map((item) => ({
        id: item.id,
        providerProfileId: item.providerProfileId,
        providerProfileStatus: item.providerProfileStatus,
        discoveryRecordId: item.discoveryRecordId,
        name: item.name,
        kind: item.kind,
        region: item.region,
        address: item.address,
        description: item.description,
        websiteUrl: item.websiteUrl,
        phone: item.phone,
        status: item.status,
        visibility: item.visibility,
        version: item.version,
        lastDecisionReason: item.lastDecisionReason,
        updatedAt: item.updatedAt,
        menuItems:
          item.kind === 'RESTAURANT'
            ? item.menuItems?.map(({ name, priceVnd }) => ({ name, priceVnd }))
            : undefined,
        indicativeNightlyPriceVnd:
          item.kind === 'HOTEL' ? item.indicativeNightlyPriceVnd : undefined,
        photoUrls: item.photoUrls?.filter((url) => safeWebsite(url)?.startsWith('https://')),
      })),
    };
  }

  async decide(
    principal: Principal,
    targetType: ModerationTargetType,
    id: string,
    decision: Decision,
  ) {
    requireAdmin(principal);
    const reason = typeof decision.reason === 'string' ? decision.reason.trim() : '';
    if (
      !reason ||
      Array.from(decision.reason).length > MAX_MODERATION_REASON_LENGTH ||
      !Number.isSafeInteger(decision.expectedVersion) ||
      decision.expectedVersion < 1 ||
      (decision.action !== 'HIDE' && decision.action !== 'RESTORE')
    ) {
      throw new BadRequestException({
        code: 'INVALID_MODERATION_DECISION',
        message: 'Use a valid action, current version and reason.',
      });
    }

    const store = targetType === 'LISTING' ? this.listings : this.reviews;
    const nextVisibility = decision.action === 'HIDE' ? 'HIDDEN' : 'VISIBLE';
    return this.db.transaction(async (client) => {
      const target = await store.lock(client, id);
      if (!target) {
        throw new NotFoundException({
          code: 'MODERATION_TARGET_NOT_FOUND',
          message: 'The content was not found.',
        });
      }
      if (target.version !== decision.expectedVersion) {
        throw new ConflictException({
          code: 'STALE_MODERATION_VERSION',
          message: 'The content has changed. Refresh it before deciding.',
        });
      }
      if (!target.eligible || target.visibility === nextVisibility) {
        throw new ConflictException({
          code: 'INVALID_MODERATION_TRANSITION',
          message: 'The content is not eligible for this action.',
        });
      }
      if (targetType === 'REVIEW' && !target.recordId) {
        throw new InternalServerErrorException('The review has no discovery record.');
      }

      const version = await store.apply(client, target, nextVisibility);
      if (version !== target.version + 1) {
        throw new ConflictException({
          code: 'STALE_MODERATION_VERSION',
          message: 'The content has changed. Refresh it before deciding.',
        });
      }
      if (target.recordId) await this.persistence.advanceReviewSet(client, target.recordId);
      const audit = await this.persistence.recordAudit(client, {
        actorUserId: principal.id,
        targetType,
        targetId: target.id,
        targetVersion: target.version,
        action: decision.action,
        reason,
        previousState: target.visibility,
        resultingState: nextVisibility,
      });
      return { targetId: target.id, version, audit };
    });
  }
}
