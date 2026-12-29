import { Injectable, ConflictException } from '@nestjs/common';
import type { PoolClient } from 'pg';

export type AuditEntry = {
  actorUserId: string;
  targetType: 'PROFILE' | 'LISTING' | 'REVIEW';
  targetId: string;
  targetVersion: number;
  action: 'APPROVE' | 'REJECT' | 'HIDE' | 'RESTORE';
  reason: string | null;
  previousState: string;
  resultingState: string;
};

@Injectable()
export class ModerationPersistence {
  async recordAudit(
    client: PoolClient,
    entry: AuditEntry,
    conflictCode = 'STALE_MODERATION_VERSION',
  ) {
    const {
      rows: [audit],
    } = await client.query<{ id: string; decided_at: Date | string }>(
      `insert into public.decision_audit
        (actor_user_id, target_type, target_id, target_version, action, reason, previous_state, resulting_state)
        values ($1, $2, $3, $4, $5, $6, $7, $8)
        on conflict (target_type, target_id, target_version) do nothing
        returning id, decided_at`,
      [
        entry.actorUserId,
        entry.targetType,
        entry.targetId,
        entry.targetVersion,
        entry.action,
        entry.reason,
        entry.previousState,
        entry.resultingState,
      ],
    );
    if (!audit)
      throw new ConflictException({
        code: conflictCode,
        message: 'A decision already exists for this version.',
      });
    const decidedAt =
      audit.decided_at instanceof Date
        ? audit.decided_at.toISOString()
        : new Date(audit.decided_at).toISOString();
    return { ...entry, id: audit.id, decidedAt };
  }

  async advanceReviewSet(client: PoolClient, recordId: string) {
    await client.query(
      `insert into public.review_set_versions (record_id) values ($1)
       on conflict (record_id) do update set version = review_set_versions.version + 1`,
      [recordId],
    );
  }
}
