import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { PoolClient } from 'pg';
import { Database } from '../database.js';
import type { Principal } from '../auth.js';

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
  version: number;
  visibility: Visibility;
  // Publication rules excluding the visibility flag, evaluated while required rows are locked.
  eligible: boolean;
};

type AuditEntry = {
  actorUserId: string;
  targetType: ModerationTargetType;
  targetId: string;
  targetVersion: number;
  action: ModerationAction;
  reason: string;
  previousState: Visibility;
  resultingState: Visibility;
};

export interface ModerationStore {
  // Listing implementations lock the current parent profile before the listing.
  lock(client: PoolClient, id: string): Promise<ModerationTarget | null>;
  // Update visibility and advance the affected eligibility or review-set version using this client.
  apply(client: PoolClient, target: ModerationTarget, visibility: Visibility): Promise<number>;
  // Reuse the immutable approval audit store and the database clock.
  recordAudit(client: PoolClient, entry: AuditEntry): Promise<{ id: string; decidedAt: string }>;
}

@Injectable()
export class ModerationService {
  constructor(
    private readonly db: Database,
    @Inject(LISTING_MODERATION_STORE) private readonly listings: ModerationStore,
    @Inject(REVIEW_MODERATION_STORE) private readonly reviews: ModerationStore,
  ) {}

  async decide(
    principal: Principal,
    targetType: ModerationTargetType,
    id: string,
    decision: Decision,
  ) {
    if (principal.role !== 'ADMIN') {
      throw new ForbiddenException({
        code: 'ADMIN_REQUIRED',
        message: 'Only administrators can moderate content.',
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

      const version = await store.apply(client, target, nextVisibility);
      if (version !== target.version + 1) {
        throw new ConflictException({
          code: 'STALE_MODERATION_VERSION',
          message: 'The content has changed. Refresh it before deciding.',
        });
      }
      const entry: AuditEntry = {
        actorUserId: principal.id,
        targetType,
        targetId: target.id,
        targetVersion: target.version,
        action: decision.action,
        reason,
        previousState: target.visibility,
        resultingState: nextVisibility,
      };
      const { id: auditId, decidedAt } = await store.recordAudit(client, entry);
      return { targetId: target.id, version, audit: { ...entry, id: auditId, decidedAt } };
    });
  }
}
