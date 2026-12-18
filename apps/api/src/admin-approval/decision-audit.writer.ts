import { Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';

export type DecisionAuditTargetType = 'PROFILE' | 'LISTING' | 'REVIEW';
export type DecisionAuditAction = 'APPROVE' | 'REJECT' | 'HIDE' | 'RESTORE';

export type DecisionAuditInput = {
  actorUserId: string;
  targetType: DecisionAuditTargetType;
  targetId: string;
  targetVersion: number;
  action: DecisionAuditAction;
  reason: string | null;
  previousState: string;
  resultingState: string;
};

export type DecisionAuditRecord = DecisionAuditInput & {
  id: string;
  decidedAt: string;
};

@Injectable()
export class DecisionAuditWriter {
  async record(client: PoolClient, entry: DecisionAuditInput): Promise<DecisionAuditRecord> {
    const result = await client.query<{ id: string; decided_at: Date | string }>(
      `insert into decision_audit (
        actor_user_id,
        target_type,
        target_id,
        target_version,
        action,
        reason,
        previous_state,
        resulting_state
      ) values ($1, $2, $3, $4, $5, $6, $7, $8)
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
    const row = result.rows[0];
    const decidedAt =
      row.decided_at instanceof Date
        ? row.decided_at.toISOString()
        : new Date(row.decided_at).toISOString();
    return {
      ...entry,
      id: row.id,
      decidedAt,
    };
  }
}
