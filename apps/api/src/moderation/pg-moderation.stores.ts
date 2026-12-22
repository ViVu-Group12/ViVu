import { ConflictException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { isUuid } from '../discovery/discovery-validation.js';
import type {
  ListingItem,
  ListingModerationStore,
  ListingPageRequest,
  ModerationTarget,
  ReviewModerationStore,
  ReviewPageRequest,
  Visibility,
} from './moderation.service.js';

// Listing and review migrations are owned by separate features. Do not serve empty
// queues or accept decisions when the corresponding storage has not been deployed.
async function requireStorage(client: PoolClient, domain: 'listings' | 'reviews') {
  const query =
    domain === 'listings'
      ? "select to_regclass('public.service_listings') is not null and to_regclass('public.provider_profiles') is not null as ready"
      : "select to_regclass('public.reviews') is not null as ready";
  if (!(await client.query(query)).rows[0].ready)
    throw new ServiceUnavailableException({
      code: 'MODERATION_STORAGE_UNAVAILABLE',
      message: 'Moderation storage is unavailable.',
    });
}

const listingFilter = `from public.service_listings s join public.provider_profiles p on p.id=s.provider_profile_id
  where s.status <> 'DRAFT' and ($1::text is null or s.status=$1)
    and ($2::text is null or s.visibility=$2)`;

@Injectable()
export class PgListingStore implements ListingModerationStore {
  async list(client: PoolClient, { status, visibility, page, pageSize }: ListingPageRequest) {
    await requireStorage(client, 'listings');
    const filters = [status ?? null, visibility ?? null];
    const count = await client.query('select count(*)::int as total ' + listingFilter, filters);
    const { rows } = await client.query<Omit<ListingItem, 'updatedAt'> & { updatedAt: Date }>(
      `select s.id,s.provider_profile_id as "providerProfileId",p.status as "providerProfileStatus",
       s.discovery_record_id as "discoveryRecordId",s.name,s.kind,s.region,s.address,s.description,
       s.website_url as "websiteUrl",s.phone,s.status,s.visibility,s.version,
       s.last_decision_reason as "lastDecisionReason",s.updated_at as "updatedAt",
       s.menu_items as "menuItems",s.indicative_nightly_price_vnd as "indicativeNightlyPriceVnd",
       s.photo_urls as "photoUrls" ${listingFilter}
       order by (s.status='PENDING') desc,s.updated_at desc,s.id limit $3 offset $4`,
      [...filters, pageSize, (page - 1) * pageSize],
    );
    return {
      total: count.rows[0].total,
      items: rows.map((row) => ({
        ...row,
        updatedAt: row.updatedAt.toISOString(),
        indicativeNightlyPriceVnd: row.indicativeNightlyPriceVnd ?? undefined,
      })),
    };
  }

  async lock(client: PoolClient, id: string) {
    if (!isUuid(id)) return null;
    await requireStorage(client, 'listings');
    // Match approval's lock order and re-check the relationship after acquiring the parent.
    const {
      rows: [parent],
    } = await client.query(
      `select p.id,p.status from public.provider_profiles p join public.service_listings s on s.provider_profile_id=p.id
       where s.id=$1 for update of p`,
      [id],
    );
    if (!parent) return null;
    const {
      rows: [row],
    } = await client.query<ModerationTarget>(
      `select id,discovery_record_id as "recordId",version,visibility,
       (status='APPROVED' and $3::boolean and discovery_record_id is not null) as eligible
       from public.service_listings where id=$1 and provider_profile_id=$2 for update`,
      [id, parent.id, parent.status === 'APPROVED'],
    );
    return row ?? null;
  }

  async apply(client: PoolClient, target: ModerationTarget, visibility: Visibility) {
    const {
      rows: [record],
    } = await client.query(
      'select provider_id from public.discovery_records where id=$1 for update',
      [target.recordId],
    );
    const owner = 'provider:' + target.id;
    if (!record || (record.provider_id.startsWith('provider:') && record.provider_id !== owner))
      throw new ConflictException('The listing is no longer linked to this place.');
    const {
      rows: [listing],
    } = await client.query(
      `update public.service_listings set visibility=$1,version=version+1,updated_at=now()
        where id=$2 and version=$3 and discovery_record_id=$4 returning version`,
      [visibility, target.id, target.version, target.recordId],
    );
    if (!listing) throw new ConflictException('The listing changed.');
    // #59 filters overlays by visibility. Only a provider-owned catalog row changes eligibility.
    if (record.provider_id === owner)
      await client.query(
        'update public.discovery_records set eligible=$1,source_updated_at=now() where id=$2',
        [visibility === 'VISIBLE', target.recordId],
      );
    return listing.version;
  }
}

// #55 excludes HIDDEN from public reviews, rating aggregates and attachments.
// A hidden row alone is not proof that it was previously published.
const wasPublished = `exists (select 1 from public.decision_audit a
  where a.target_type='REVIEW' and a.target_id=r.id::text
  and a.target_version=r.evidence_version-1 and a.action='HIDE'
  and a.previous_state='VISIBLE' and a.resulting_state='HIDDEN')`;
const reviewFilter = `from public.reviews r where r.evidence_version>=1
  and (r.publication_state='PUBLISHED' or (r.publication_state='HIDDEN' and ${wasPublished}))
  and ($1::text is null or r.publication_state=$1)`;
const reviewProjection = `r.id,r.discovery_record_id as "recordId",r.evidence_version as version,
   case when r.publication_state='HIDDEN' then 'HIDDEN' else 'VISIBLE' end as visibility`;

@Injectable()
export class PgReviewStore implements ReviewModerationStore {
  async list(client: PoolClient, { status, page, pageSize }: ReviewPageRequest) {
    await requireStorage(client, 'reviews');
    const state = status === 'VISIBLE' ? 'PUBLISHED' : (status ?? null);
    const count = await client.query('select count(*)::int as total ' + reviewFilter, [state]);
    const { rows } = await client.query(
      `select ${reviewProjection},r.rating,r.content ${reviewFilter}
       order by r.submitted_at desc,r.id limit $2 offset $3`,
      [state, pageSize, (page - 1) * pageSize],
    );
    return { items: rows, total: count.rows[0].total };
  }

  async lock(client: PoolClient, id: string) {
    if (!isUuid(id)) return null;
    await requireStorage(client, 'reviews');
    const {
      rows: [row],
    } = await client.query<ModerationTarget>(
      `select ${reviewProjection},(r.publication_state='PUBLISHED' or
        (r.publication_state='HIDDEN' and ${wasPublished})) as eligible
        from public.reviews r where r.id=$1 for update`,
      [id],
    );
    return row ?? null;
  }

  async apply(client: PoolClient, target: ModerationTarget, visibility: Visibility) {
    const {
      rows: [review],
    } = await client.query(
      `update public.reviews set publication_state=$1,evidence_version=evidence_version+1
       where id=$2 and evidence_version=$3 and discovery_record_id=$4 and publication_state=$5
       returning evidence_version`,
      [
        visibility === 'HIDDEN' ? 'HIDDEN' : 'PUBLISHED',
        target.id,
        target.version,
        target.recordId,
        visibility === 'HIDDEN' ? 'PUBLISHED' : 'HIDDEN',
      ],
    );
    if (!review) throw new ConflictException('The review changed.');
    return review.evidence_version;
  }
}
