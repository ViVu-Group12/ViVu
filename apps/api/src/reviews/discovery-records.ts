import { Injectable, NotFoundException } from '@nestjs/common';
import { Database } from '../database.js';
import { isUuid, safeWebsite } from '../discovery/discovery-validation.js';

@Injectable()
export class DiscoveryRecordCatalog {
  constructor(private readonly db: Database) {}

  private async isAvailableAsync(recordId: string): Promise<boolean> {
    if (!isUuid(recordId)) return false;
    const {
      rows: [record],
    } = await this.db.pool.query<{
      id: string;
      provider_id: string;
      source_url: string;
      listings: string | null;
      profiles: string | null;
    }>(
      `select id, provider_id, source_url,
                to_regclass('public.service_listings') as listings,
                to_regclass('public.provider_profiles') as profiles
         from public.discovery_records
         where id = $1 and eligible = true
         limit 1`,
      [recordId],
    );
    if (!record || !safeWebsite(record.source_url)) return false;
    // Match PgPublicReviewSource (#67): provider-owned records require approved, visible listing and approved profile.
    if (record.provider_id.startsWith('provider:')) {
      if (!record.listings || !record.profiles) return false;
      const visible = await this.db.pool.query(
        `select 1
           from public.service_listings s
           join public.provider_profiles p on p.id = s.provider_profile_id
           where s.discovery_record_id = $1
             and s.status = 'APPROVED'
             and s.visibility = 'VISIBLE'
             and p.status = 'APPROVED'
             and 'provider:' || s.id::text = $2
           limit 1`,
        [record.id, record.provider_id],
      );
      return Boolean(visible.rowCount);
    }
    return true;
  }

  async assertAvailableAsync(recordId: string): Promise<string> {
    if (!(await this.isAvailableAsync(recordId))) {
      throw new NotFoundException({
        code: 'DISCOVERY_RECORD_NOT_FOUND',
        message: 'Discovery record is not available.',
      });
    }
    return recordId;
  }
}
