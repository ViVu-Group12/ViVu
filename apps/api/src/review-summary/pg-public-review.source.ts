import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { Database } from '../database.js';
import { isUuid, safeWebsite, toIsoTimestamp } from '../discovery/discovery-validation.js';
import type { PublicReviewSource } from './review-summary.service.js';

@Injectable()
export class PgPublicReviewSource implements PublicReviewSource {
  constructor(private readonly db: Database) {}

  async load(recordId: string) {
    if (!isUuid(recordId)) return null;
    return this.db.transaction(async (client) => {
      await client.query('set transaction isolation level repeatable read read only');
      const {
        rows: [record],
      } = await client.query(
        `select id, provider_id, source_url, to_regclass('public.reviews') as reviews,
                to_regclass('public.service_listings') as listings, to_regclass('public.provider_profiles') as profiles,
                to_regclass('public.review_set_versions') as versions
         from public.discovery_records where id=$1 and eligible=true`,
        [recordId],
      );
      if (!record || !safeWebsite(record.source_url)) return null;
      // Provider overlays on independent catalog records do not own the underlying place.
      if (record.provider_id.startsWith('provider:')) {
        if (!record.listings || !record.profiles) return null;
        const visible = await client.query(
          `select 1 from public.service_listings s join public.provider_profiles p on p.id=s.provider_profile_id
           where s.discovery_record_id=$1 and s.status='APPROVED' and s.visibility='VISIBLE'
           and p.status='APPROVED' and 'provider:' || s.id::text=$2`,
          [record.id, record.provider_id],
        );
        if (!visible.rowCount) return null;
      }
      // Review storage (#55) and moderation (#61) can deploy independently.
      if (!record.reviews)
        throw new ServiceUnavailableException({
          code: 'REVIEW_SOURCE_UNAVAILABLE',
          message: 'Review storage is unavailable.',
        });
      const version = record.versions
        ? (
            await client.query(
              'select version from public.review_set_versions where record_id=$1',
              [record.id],
            )
          ).rows[0]?.version
        : null;
      const { rows } = await client.query<{
        id: string;
        content: string;
        submitted_at: Date;
        evidence_version: number;
      }>(
        `select id, content, submitted_at, evidence_version from public.reviews
          where discovery_record_id=$1 and publication_state='PUBLISHED'
          order by submitted_at desc, id`,
        [record.id],
      );
      return {
        version: JSON.stringify([version ?? 0, rows.map((row) => row.evidence_version)]),
        reviews: rows.map((row) => ({
          id: row.id,
          content: row.content,
          submittedAt: toIsoTimestamp(row.submitted_at),
        })),
      };
    });
  }
}
