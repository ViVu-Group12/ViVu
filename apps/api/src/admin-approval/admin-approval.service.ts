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
import type { ListingMenuItem } from '../db/schema.js';
import {
  fold,
  isUuid,
  safePhone,
  safeWebsite,
  toIsoTimestamp,
} from '../discovery/discovery-validation.js';
import { ModerationPersistence, type AuditEntry } from '../moderation/moderation.persistence.js';
import type { AdminProviderQueueQueryDto, ApprovalAction, ApprovalDecisionDto } from './dto.js';

type ProviderProfileRow = {
  id: string;
  owner_user_id: string;
  business_name: string;
  address: string;
  contact_email: string;
  website_url: string | null;
  phone: string | null;
  photo_urls: string[] | null;
  status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED';
  version: number;
  last_decision_reason: string | null;
  updated_at: Date | string;
};

type ServiceListingRow = {
  id: string;
  provider_profile_id: string;
  discovery_record_id: string | null;
  name: string;
  kind: 'RESTAURANT' | 'HOTEL';
  region: string;
  address: string;
  description: string;
  website_url: string | null;
  phone: string | null;
  menu_items: ListingMenuItem[] | null;
  indicative_nightly_price_vnd: number | null;
  photo_urls: string[] | null;
  status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'ARCHIVED';
  visibility: 'VISIBLE' | 'HIDDEN';
  version: number;
  last_decision_reason: string | null;
  goong_match_choice: 'UNDECIDED' | 'LINK_GOONG' | 'NEW_PLACE';
  linked_goong_place_id: string | null;
  updated_at: Date | string;
};

export type AdminProviderProfileResponse = {
  id: string;
  ownerUserId: string;
  businessName: string;
  address: string;
  contactEmail: string;
  websiteUrl: string | null;
  phone: string | null;
  status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED';
  version: number;
  lastDecisionReason: string | null;
  updatedAt: string;
  photoUrls: string[];
};

export type DecisionAuditRecord = AuditEntry & {
  id: string;
  decidedAt: string;
};

export type DecisionResultResponse = {
  targetId: string;
  version: number;
  audit: DecisionAuditRecord;
};

const MAX_PG_INT = 2_147_483_647;

// Covers all 63 Vietnamese provinces/centrally-governed cities plus major tourist town aliases.
const REGION_COORDINATES: Array<[string, { lat: number; lng: number }]> = [
  ['ha noi', { lat: 21.0285, lng: 105.8542 }],
  ['hanoi', { lat: 21.0285, lng: 105.8542 }],
  ['ho chi minh', { lat: 10.7769, lng: 106.7009 }],
  ['saigon', { lat: 10.7769, lng: 106.7009 }],
  ['sai gon', { lat: 10.7769, lng: 106.7009 }],
  ['tp hcm', { lat: 10.7769, lng: 106.7009 }],
  ['da nang', { lat: 16.0544, lng: 108.2022 }],
  ['danang', { lat: 16.0544, lng: 108.2022 }],
  ['hai phong', { lat: 20.8449, lng: 106.6881 }],
  ['can tho', { lat: 10.0452, lng: 105.7469 }],
  ['hoi an', { lat: 15.8801, lng: 108.338 }],
  ['phu quoc', { lat: 10.2899, lng: 103.984 }],
  ['nha trang', { lat: 12.2388, lng: 109.1967 }],
  ['da lat', { lat: 11.9404, lng: 108.4583 }],
  ['ha long', { lat: 20.9101, lng: 107.1839 }],
  ['sa pa', { lat: 22.3364, lng: 103.8438 }],
  ['sapa', { lat: 22.3364, lng: 103.8438 }],
  ['quy nhon', { lat: 13.783, lng: 109.2197 }],
  ['vung tau', { lat: 10.4114, lng: 107.1362 }],
  ['phan thiet', { lat: 10.9289, lng: 108.1021 }],
  ['mui ne', { lat: 10.9333, lng: 108.2872 }],
  ['hue', { lat: 16.4637, lng: 107.5909 }],
  ['thua thien hue', { lat: 16.4637, lng: 107.5909 }],
  ['an giang', { lat: 10.5216, lng: 105.1259 }],
  ['ba ria', { lat: 10.5417, lng: 107.243 }],
  ['bac giang', { lat: 21.2819, lng: 106.1975 }],
  ['bac kan', { lat: 22.147, lng: 105.8348 }],
  ['bac lieu', { lat: 9.294, lng: 105.7216 }],
  ['bac ninh', { lat: 21.1861, lng: 106.0763 }],
  ['ben tre', { lat: 10.2434, lng: 106.3756 }],
  ['binh dinh', { lat: 13.783, lng: 109.2197 }],
  ['binh duong', { lat: 11.3254, lng: 106.477 }],
  ['binh phuoc', { lat: 11.7512, lng: 106.7235 }],
  ['binh thuan', { lat: 10.9289, lng: 108.1021 }],
  ['ca mau', { lat: 9.1768, lng: 105.1524 }],
  ['cao bang', { lat: 22.6657, lng: 106.2579 }],
  ['dak lak', { lat: 12.6667, lng: 108.05 }],
  ['dak nong', { lat: 12.0042, lng: 107.6907 }],
  ['dien bien', { lat: 21.386, lng: 103.023 }],
  ['dong nai', { lat: 10.9574, lng: 106.8427 }],
  ['dong thap', { lat: 10.4938, lng: 105.6882 }],
  ['gia lai', { lat: 13.9833, lng: 108.0 }],
  ['ha giang', { lat: 22.8233, lng: 104.9836 }],
  ['ha nam', { lat: 20.5411, lng: 105.9229 }],
  ['ha tinh', { lat: 18.3428, lng: 105.9057 }],
  ['hai duong', { lat: 20.9373, lng: 106.3146 }],
  ['hau giang', { lat: 9.7579, lng: 105.6413 }],
  ['hoa binh', { lat: 20.8133, lng: 105.3383 }],
  ['hung yen', { lat: 20.6464, lng: 106.0511 }],
  ['khanh hoa', { lat: 12.2585, lng: 109.0526 }],
  ['kien giang', { lat: 10.0125, lng: 105.0809 }],
  ['kon tum', { lat: 14.3497, lng: 108.0005 }],
  ['lai chau', { lat: 22.3864, lng: 103.4703 }],
  ['lam dong', { lat: 11.9404, lng: 108.4583 }],
  ['lang son', { lat: 21.8537, lng: 106.7615 }],
  ['lao cai', { lat: 22.4809, lng: 103.9755 }],
  ['long an', { lat: 10.5359, lng: 106.4137 }],
  ['nam dinh', { lat: 20.4388, lng: 106.1621 }],
  ['nghe an', { lat: 18.6796, lng: 105.6813 }],
  ['ninh binh', { lat: 20.2506, lng: 105.9745 }],
  ['ninh thuan', { lat: 11.5643, lng: 108.9886 }],
  ['phu tho', { lat: 21.3227, lng: 105.402 }],
  ['phu yen', { lat: 13.0955, lng: 109.3209 }],
  ['quang binh', { lat: 17.4689, lng: 106.6223 }],
  ['quang nam', { lat: 15.5394, lng: 108.0191 }],
  ['quang ngai', { lat: 15.1214, lng: 108.8044 }],
  ['quang ninh', { lat: 21.0064, lng: 107.2925 }],
  ['quang tri', { lat: 16.8163, lng: 107.1003 }],
  ['soc trang', { lat: 9.6037, lng: 105.98 }],
  ['son la', { lat: 21.3256, lng: 103.9188 }],
  ['tay ninh', { lat: 11.3352, lng: 106.1099 }],
  ['thai binh', { lat: 20.4463, lng: 106.3366 }],
  ['thai nguyen', { lat: 21.5672, lng: 105.8252 }],
  ['thanh hoa', { lat: 19.8067, lng: 105.7852 }],
  ['tien giang', { lat: 10.36, lng: 106.36 }],
  ['tra vinh', { lat: 9.9347, lng: 106.3453 }],
  ['tuyen quang', { lat: 21.8236, lng: 105.2142 }],
  ['vinh long', { lat: 10.2537, lng: 105.9722 }],
  ['vinh phuc', { lat: 21.3089, lng: 105.6049 }],
  ['yen bai', { lat: 21.7168, lng: 104.8986 }],
];

function regionCoordinates(region: string): { lat: number; lng: number } {
  const normalized = fold(region);
  for (const [key, coords] of REGION_COORDINATES) {
    if (normalized.includes(key)) return coords;
  }
  return { lat: 16.0544, lng: 108.2022 };
}

function requireAdmin(principal: Principal | undefined): asserts principal is Principal {
  if (!principal || principal.role !== 'ADMIN') {
    throw new ForbiddenException({
      code: 'ADMIN_REQUIRED',
      message: 'Only administrators can review provider approvals.',
    });
  }
}

function normalizeDecision(dto: ApprovalDecisionDto): {
  expectedVersion: number;
  action: ApprovalAction;
  reason: string | null;
} {
  const expectedVersion = dto?.expectedVersion;
  if (
    typeof expectedVersion !== 'number' ||
    !Number.isInteger(expectedVersion) ||
    expectedVersion < 1 ||
    expectedVersion > MAX_PG_INT
  ) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'expectedVersion must be a positive integer.',
    });
  }
  if (dto.action !== 'APPROVE' && dto.action !== 'REJECT') {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'action must be APPROVE or REJECT.',
    });
  }
  if (dto.reason !== undefined && typeof dto.reason !== 'string') {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'reason must be a string.',
    });
  }
  if (typeof dto.reason === 'string' && (dto.reason.includes('\0') || dto.reason.length > 1000)) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'reason is invalid or exceeds 1000 characters.',
    });
  }
  const trimmed = typeof dto.reason === 'string' ? dto.reason.trim() : '';
  if (dto.action === 'REJECT' && !trimmed) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'A nonblank reason is required to reject a submission.',
    });
  }
  if (dto.action === 'APPROVE' && dto.reason !== undefined && !trimmed) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'Reason must not be blank when provided.',
    });
  }
  return {
    expectedVersion,
    action: dto.action,
    reason: trimmed ? trimmed : null,
  };
}

function safeHttpsPhotoUrls(urls: string[] | null): string[] {
  if (!Array.isArray(urls)) return [];
  return urls
    .map((url) => safeWebsite(url))
    .filter((url): url is string => url !== null && url.startsWith('https://'));
}

function toProviderProfileResponse(row: ProviderProfileRow): AdminProviderProfileResponse {
  return {
    id: row.id,
    ownerUserId: row.owner_user_id,
    businessName: row.business_name,
    address: row.address,
    contactEmail: row.contact_email,
    websiteUrl: row.website_url,
    phone: row.phone,
    status: row.status,
    version: row.version,
    lastDecisionReason: row.last_decision_reason,
    updatedAt: toIsoTimestamp(row.updated_at) ?? new Date(0).toISOString(),
    photoUrls: safeHttpsPhotoUrls(row.photo_urls),
  };
}

function normalizeMenuItems(raw: unknown): ListingMenuItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const items: ListingMenuItem[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === 'object' &&
      typeof (item as { name?: unknown }).name === 'string' &&
      typeof (item as { priceVnd?: unknown }).priceVnd === 'number' &&
      Number.isInteger((item as { priceVnd: number }).priceVnd) &&
      (item as { priceVnd: number }).priceVnd >= 0
    ) {
      items.push({
        name: (item as { name: string }).name,
        priceVnd: (item as { priceVnd: number }).priceVnd,
      });
    }
  }
  return items;
}

function computeIndicativePrice(row: ServiceListingRow): number | null {
  if (row.kind === 'HOTEL') {
    return typeof row.indicative_nightly_price_vnd === 'number' &&
      row.indicative_nightly_price_vnd >= 0
      ? row.indicative_nightly_price_vnd
      : null;
  }
  const menuItems = normalizeMenuItems(row.menu_items);
  if (!menuItems || menuItems.length === 0) return null;
  return menuItems.reduce(
    (min, item) => (item.priceVnd < min ? item.priceVnd : min),
    menuItems[0].priceVnd,
  );
}

function buildSearchText(row: ServiceListingRow): string {
  return fold([row.name, row.region, row.address, row.description, row.kind].join(' '));
}

function pgUniqueConstraint(error: unknown): string | null {
  const pgError = error as { code?: string; constraint?: string } | null;
  if (pgError?.code !== '23505') return null;
  return pgError.constraint ?? '';
}

@Injectable()
export class AdminApprovalService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(ModerationPersistence) private readonly persistence: ModerationPersistence,
  ) {}

  async listProfiles(principal: Principal, query: AdminProviderQueueQueryDto) {
    requireAdmin(principal);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const offset = (page - 1) * pageSize;

    return this.db.transaction(async (client) => {
      await client.query('set transaction isolation level repeatable read, read only');
      const conditions = ["status <> 'DRAFT'"];
      const values: unknown[] = [];
      if (query.status) {
        values.push(query.status);
        conditions.push(`status = $${values.length}`);
      }
      const where = conditions.join(' and ');

      const countResult = await client.query<{ total: number }>(
        `select count(*)::int as total from provider_profiles where ${where}`,
        values,
      );
      const total = countResult.rows[0]?.total ?? 0;

      const listValues = [...values, pageSize, offset];
      const rows = await client.query<ProviderProfileRow>(
        `select * from provider_profiles
         where ${where}
         order by case when status = 'PENDING' then 0 else 1 end, updated_at desc, id asc
         limit $${values.length + 1} offset $${values.length + 2}`,
        listValues,
      );
      return {
        items: rows.rows.map(toProviderProfileResponse),
        page,
        total,
      };
    });
  }

  async decideProfile(
    principal: Principal,
    profileId: string,
    dto: ApprovalDecisionDto,
  ): Promise<DecisionResultResponse> {
    requireAdmin(principal);
    const { expectedVersion, action, reason } = normalizeDecision(dto);
    if (!isUuid(profileId)) {
      throw new NotFoundException({
        code: 'PROFILE_NOT_FOUND',
        message: 'Provider profile not found.',
      });
    }

    try {
      return await this.db.transaction(async (client) => {
        const currentResult = await client.query<ProviderProfileRow>(
          'select * from provider_profiles where id = $1 for update',
          [profileId],
        );
        const current = currentResult.rows[0];
        if (!current) {
          throw new NotFoundException({
            code: 'PROFILE_NOT_FOUND',
            message: 'Provider profile not found.',
          });
        }
        if (current.version !== expectedVersion) {
          throw new ConflictException({
            code: 'STALE_VERSION',
            message: 'The provider profile has changed. Refresh before deciding.',
          });
        }
        if (current.status !== 'PENDING') {
          throw new ConflictException({
            code: 'INVALID_STATE_TRANSITION',
            message: 'Only pending provider profiles can be approved or rejected.',
          });
        }

        const nextStatus = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
        const nextVersion = current.version + 1;

        const updated = await client.query<{ id: string; version: number }>(
          `update provider_profiles
           set status = $2,
               version = $3,
               last_decision_reason = $4,
               updated_at = now()
           where id = $1 and version = $5
           returning id, version`,
          [current.id, nextStatus, nextVersion, reason, current.version],
        );
        if (updated.rowCount !== 1) {
          throw new ConflictException({
            code: 'STALE_VERSION',
            message: 'The provider profile has changed. Refresh before deciding.',
          });
        }

        if (action === 'APPROVE') {
          // Lock the applicant's user row and grant PROVIDER only to TRAVELER accounts.
          // Existing ADMIN accounts are never downgraded; no private Trip access is granted.
          const ownerResult = await client.query<{ id: string; role: string }>(
            'select id, role from users where id = $1 for update',
            [current.owner_user_id],
          );
          const owner = ownerResult.rows[0];
          if (owner && owner.role === 'TRAVELER') {
            await client.query(
              "update users set role = 'PROVIDER' where id = $1 and role = 'TRAVELER'",
              [owner.id],
            );
          }
        }

        const audit = await this.persistence.recordAudit(
          client,
          {
            actorUserId: principal.id,
            targetType: 'PROFILE',
            targetId: current.id,
            targetVersion: current.version,
            action,
            reason,
            previousState: current.status,
            resultingState: nextStatus,
          },
          'STALE_VERSION',
        );

        return {
          targetId: current.id,
          version: nextVersion,
          audit,
        };
      });
    } catch (error) {
      const constraint = pgUniqueConstraint(error);
      if (constraint === '' || constraint === 'decision_audit_target_version_key') {
        throw new ConflictException({
          code: 'STALE_VERSION',
          message: 'A decision for this provider profile version has already been recorded.',
        });
      }
      throw error;
    }
  }

  async decideService(
    principal: Principal,
    serviceId: string,
    dto: ApprovalDecisionDto,
  ): Promise<DecisionResultResponse> {
    requireAdmin(principal);
    const { expectedVersion, action, reason } = normalizeDecision(dto);
    if (!isUuid(serviceId)) {
      throw new NotFoundException({
        code: 'SERVICE_NOT_FOUND',
        message: 'Service listing not found.',
      });
    }

    try {
      return await this.db.transaction(async (client) => {
        const lookup = await client.query<{ provider_profile_id: string }>(
          'select provider_profile_id from service_listings where id = $1',
          [serviceId],
        );
        const parentProfileId = lookup.rows[0]?.provider_profile_id;
        if (!parentProfileId) {
          throw new NotFoundException({
            code: 'SERVICE_NOT_FOUND',
            message: 'Service listing not found.',
          });
        }

        // Consistent lock ordering: lock parent ProviderProfile before child ServiceListing.
        const parentResult = await client.query<{
          id: string;
          status: ProviderProfileRow['status'];
          website_url: string | null;
          phone: string | null;
        }>(
          'select id, status, website_url, phone from provider_profiles where id = $1 for update',
          [parentProfileId],
        );
        const parent = parentResult.rows[0];
        if (!parent) {
          throw new NotFoundException({
            code: 'SERVICE_NOT_FOUND',
            message: 'Service listing not found.',
          });
        }

        const listingResult = await client.query<ServiceListingRow>(
          'select * from service_listings where id = $1 and provider_profile_id = $2 for update',
          [serviceId, parent.id],
        );
        const listing = listingResult.rows[0];
        if (!listing) {
          throw new NotFoundException({
            code: 'SERVICE_NOT_FOUND',
            message: 'Service listing not found.',
          });
        }

        if (listing.version !== expectedVersion) {
          throw new ConflictException({
            code: 'STALE_VERSION',
            message: 'The service listing has changed. Refresh before deciding.',
          });
        }
        if (listing.status !== 'PENDING') {
          throw new ConflictException({
            code: 'INVALID_STATE_TRANSITION',
            message: 'Only pending service listings can be approved or rejected.',
          });
        }
        if (action === 'APPROVE' && parent.status !== 'APPROVED') {
          throw new ConflictException({
            code: 'PARENT_PROFILE_NOT_APPROVED',
            message: 'Cannot approve a service listing until its provider profile is approved.',
          });
        }

        const nextStatus = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
        const nextVersion = listing.version + 1;
        // Preserve visibility: approving a HIDDEN resubmitted listing must keep it HIDDEN
        // and withhold discovery eligibility until a separate restore decision.
        const shouldBePublic =
          action === 'APPROVE' && parent.status === 'APPROVED' && listing.visibility === 'VISIBLE';

        const discoveryRecordId = await this.syncDiscoveryRecord(
          client,
          listing,
          parent,
          action,
          shouldBePublic,
        );

        const updated = await client.query<{ id: string; version: number }>(
          `update service_listings
           set status = $2,
               version = $3,
               last_decision_reason = $4,
               discovery_record_id = $5,
               updated_at = now()
           where id = $1 and version = $6
           returning id, version`,
          [listing.id, nextStatus, nextVersion, reason, discoveryRecordId, listing.version],
        );
        if (updated.rowCount !== 1) {
          throw new ConflictException({
            code: 'STALE_VERSION',
            message: 'The service listing has changed. Refresh before deciding.',
          });
        }

        const audit = await this.persistence.recordAudit(
          client,
          {
            actorUserId: principal.id,
            targetType: 'LISTING',
            targetId: listing.id,
            targetVersion: listing.version,
            action,
            reason,
            previousState: listing.status,
            resultingState: nextStatus,
          },
          'STALE_VERSION',
        );

        return {
          targetId: listing.id,
          version: nextVersion,
          audit,
        };
      });
    } catch (error) {
      const constraint = pgUniqueConstraint(error);
      if (constraint === 'service_listings_active_discovery_record_idx') {
        throw new ConflictException({
          code: 'DISCOVERY_RECORD_ALREADY_LINKED',
          message: 'Another active service listing is already linked to this discovery place.',
        });
      }
      if (constraint === '' || constraint === 'decision_audit_target_version_key') {
        throw new ConflictException({
          code: 'STALE_VERSION',
          message: 'A decision for this service listing version has already been recorded.',
        });
      }
      throw error;
    }
  }

  private async syncDiscoveryRecord(
    client: PoolClient,
    listing: ServiceListingRow,
    parent: { website_url: string | null; phone: string | null },
    action: ApprovalAction,
    shouldBePublic: boolean,
  ): Promise<string | null> {
    const providerKey = `provider:${listing.id}`;

    if (action === 'REJECT') {
      // Only withdraw a provider-owned discovery row. Curated/Goong base records stay intact
      // and CatalogDiscoveryService's RESOLVED_CATALOG_CTE stops overlaying rejected listings.
      if (listing.discovery_record_id) {
        const existing = await client.query<{ id: string; provider_id: string }>(
          'select id, provider_id from discovery_records where id = $1 for update',
          [listing.discovery_record_id],
        );
        if (existing.rows[0]?.provider_id === providerKey) {
          await client.query(
            'update discovery_records set eligible = false, source_updated_at = now() where id = $1',
            [listing.discovery_record_id],
          );
        }
      }
      return listing.discovery_record_id;
    }

    // Confirmed Goong match: link non-destructively to an existing curated/Goong discovery record
    // without overwriting its base fields, letting CatalogDiscoveryService's RESOLVED_CATALOG_CTE
    // overlay approved Provider fields and cleanly revert if hidden, rejected, or archived.
    if (listing.goong_match_choice === 'LINK_GOONG' && listing.linked_goong_place_id) {
      const matched = await client.query<{ id: string; provider_id: string }>(
        `select id, provider_id from discovery_records
         where provider_id not like 'provider:%'
           and (
             provider_id = $1
             or provider_id = 'goong:' || $1
             or provider_id = 'curated:' || $1
           )
         order by case
           when provider_id = 'goong:' || $1 then 0
           when provider_id = 'curated:' || $1 then 1
           else 2
         end, id asc
         limit 1
         for update`,
        [listing.linked_goong_place_id],
      );
      const goongRecord = matched.rows[0];
      if (goongRecord) {
        const conflict = await client.query<{ id: string }>(
          `select id from service_listings
           where discovery_record_id = $1 and status <> 'ARCHIVED' and id <> $2
           limit 1`,
          [goongRecord.id, listing.id],
        );
        if (conflict.rows[0]) {
          throw new ConflictException({
            code: 'DISCOVERY_RECORD_ALREADY_LINKED',
            message: 'Another active service listing is already linked to this discovery place.',
          });
        }
        // Withdraw any prior standalone provider:<id> record if this listing switched to LINK_GOONG.
        await client.query(
          'update discovery_records set eligible = false, source_updated_at = now() where provider_id = $1',
          [providerKey],
        );
        return goongRecord.id;
      }
      // Fallback: no matching base Goong row exists in discovery_records yet; publish as provider:<id>.
    }

    // Pre-linked non-provider base record (when not switching to NEW_PLACE): preserve non-destructively.
    if (listing.discovery_record_id && listing.goong_match_choice !== 'NEW_PLACE') {
      const existing = await client.query<{ id: string; provider_id: string }>(
        'select id, provider_id from discovery_records where id = $1 for update',
        [listing.discovery_record_id],
      );
      if (existing.rows[0] && !existing.rows[0].provider_id.startsWith('provider:')) {
        return existing.rows[0].id;
      }
    }

    const indicativePrice = computeIndicativePrice(listing);
    const websiteUrl = safeWebsite(listing.website_url) ?? safeWebsite(parent.website_url);
    const phone = safePhone(listing.phone) ?? safePhone(parent.phone);
    const sourceUrl = websiteUrl ?? `https://vivu.vn/providers/services/${listing.id}`;
    const categories = [listing.kind === 'HOTEL' ? 'accommodation' : 'catering'];
    const searchText = buildSearchText(listing);

    // Reuse an existing provider:<listing.id> row if one was created on an earlier approval.
    const existingProviderRow = await client.query<{ id: string }>(
      'select id from discovery_records where provider_id = $1 for update',
      [providerKey],
    );
    const providerRecord = existingProviderRow.rows[0];
    if (providerRecord) {
      await client.query(
        `update discovery_records
         set name = $2,
             kind = $3,
             region = $4,
             address = $5,
             categories = $6,
             indicative_price = $7,
             website_url = $8,
             phone = $9,
             source_url = $10,
             source_updated_at = now(),
             eligible = $11,
             search_text = $12
         where id = $1`,
        [
          providerRecord.id,
          listing.name,
          listing.kind,
          listing.region,
          listing.address,
          categories,
          indicativePrice,
          websiteUrl,
          phone,
          sourceUrl,
          shouldBePublic,
          searchText,
        ],
      );
      return providerRecord.id;
    }

    const coords = regionCoordinates(listing.region);
    const inserted = await client.query<{ id: string }>(
      `insert into discovery_records (
        provider_id,
        name,
        kind,
        region,
        address,
        lat,
        lng,
        categories,
        indicative_price,
        website_url,
        phone,
        source_url,
        fetched_at,
        source_updated_at,
        eligible,
        search_text
      ) values (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, now(), now(), $13, $14
      )
      returning id`,
      [
        providerKey,
        listing.name,
        listing.kind,
        listing.region,
        listing.address,
        coords.lat,
        coords.lng,
        categories,
        indicativePrice,
        websiteUrl,
        phone,
        sourceUrl,
        shouldBePublic,
        searchText,
      ],
    );
    return inserted.rows[0].id;
  }
}
