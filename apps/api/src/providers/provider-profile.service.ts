import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { Database } from '../database.js';
import type { ProviderProfileDraftDto, ProviderProfileEditDto } from './provider-profile.dto.js';

type Profile = {
  id: string;
  ownerUserId: string;
  businessName: string;
  address: string;
  contactEmail: string;
  websiteUrl: string | null;
  phone: string | null;
  photoUrls: string[];
  status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED';
  version: number;
  lastDecisionReason: string | null;
  updatedAt: Date;
};

const profileColumns = `
  id, owner_user_id as "ownerUserId", business_name as "businessName", address,
  contact_email as "contactEmail", website_url as "websiteUrl", phone,
  photo_urls as "photoUrls", status, version,
  last_decision_reason as "lastDecisionReason", updated_at as "updatedAt"
`;

function draftValues(ownerId: string, draft: ProviderProfileDraftDto) {
  return [
    ownerId,
    draft.businessName.trim(),
    draft.address.trim(),
    draft.contactEmail.trim(),
    draft.websiteUrl ?? null,
    draft.phone?.trim() ?? null,
    draft.photoUrls ?? [],
  ] as const;
}

@Injectable()
export class ProviderProfileService {
  constructor(private readonly db: Database) {}

  async get(ownerId: string) {
    const { rows } = await this.db.pool.query<Profile>(
      `select ${profileColumns} from provider_profiles where owner_user_id = $1`,
      [ownerId],
    );
    if (!rows[0]) throw new NotFoundException('Business profile not found');
    return rows[0];
  }

  async create(ownerId: string, draft: ProviderProfileDraftDto) {
    const { rows } = await this.db.pool.query<Profile>(
      `insert into provider_profiles
         (owner_user_id, business_name, address, contact_email, website_url, phone, photo_urls)
       values ($1, $2, $3, $4, $5, $6, $7)
       on conflict (owner_user_id) do nothing
       returning ${profileColumns}`,
      [...draftValues(ownerId, draft)],
    );
    if (!rows[0]) throw new ConflictException('A business profile already exists');
    return rows[0];
  }

  update(ownerId: string, draft: ProviderProfileEditDto) {
    return this.db.transaction(async (client) => {
      const current = await this.lockOwnedProfile(client, ownerId);
      this.checkVersion(current, draft.expectedVersion);
      const values = draftValues(ownerId, draft);
      const [, businessName, address, contactEmail, websiteUrl, phone, photoUrls] = values;
      if (
        current.businessName === businessName &&
        current.address === address &&
        current.contactEmail === contactEmail &&
        current.websiteUrl === websiteUrl &&
        current.phone === phone &&
        current.photoUrls.length === photoUrls.length &&
        current.photoUrls.every((url, index) => url === photoUrls[index])
      ) {
        return current;
      }
      const { rows } = await client.query<Profile>(
        `update provider_profiles
         set business_name = $2, address = $3, contact_email = $4, website_url = $5,
             phone = $6, photo_urls = $7, status = 'DRAFT', version = version + 1,
             last_decision_reason = null, updated_at = now()
         where owner_user_id = $1
         returning ${profileColumns}`,
        [...values],
      );
      return rows[0];
    });
  }

  submit(ownerId: string, expectedVersion: number) {
    return this.db.transaction(async (client) => {
      const current = await this.lockOwnedProfile(client, ownerId);
      if (current.status === 'PENDING' && expectedVersion === current.version - 1) return current;
      this.checkVersion(current, expectedVersion);
      if (current.status === 'PENDING') return current;
      if (current.status !== 'DRAFT') {
        throw new ConflictException('Save a corrected draft before submitting');
      }
      const { rows } = await client.query<Profile>(
        `update provider_profiles
         set status = 'PENDING', version = version + 1, updated_at = now()
         where owner_user_id = $1
         returning ${profileColumns}`,
        [ownerId],
      );
      return rows[0];
    });
  }

  private async lockOwnedProfile(client: PoolClient, ownerId: string) {
    const { rows } = await client.query<Profile>(
      `select ${profileColumns} from provider_profiles where owner_user_id = $1 for update`,
      [ownerId],
    );
    if (!rows[0]) throw new NotFoundException('Business profile not found');
    return rows[0];
  }

  private checkVersion(profile: Profile, expectedVersion: number) {
    if (profile.version !== expectedVersion) {
      throw new ConflictException('The business profile has changed');
    }
  }
}
