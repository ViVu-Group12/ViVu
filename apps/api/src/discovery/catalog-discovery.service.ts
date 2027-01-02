import { curated, restaurantExtras } from './curated-restaurants.js';
import { Logger, BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Database } from '../database.js';
import { fold, isUuid, safePhone, safeWebsite, toIsoTimestamp } from './discovery-validation.js';
import {
  kinds,
  placeTypes,
  type DiscoveryRecord as NaturalDiscoveryRecord,
  type Kind,
  type PlaceType,
} from './types.js';

type Row = {
  id: string;
  provider_id: string;
  name: string;
  kind: string;
  region: string;
  address: string;
  lat: number;
  lng: number;
  categories: string[];
  indicative_price: string | null;
  website_url: string | null;
  phone: string | null;
  source_url: string;
  fetched_at: Date | string;
  source_updated_at: Date | string | null;
  provider_override?: boolean;
  service_listing_id?: string | null;
  menu_items?: unknown;
  photo_urls?: string[] | null;
};

const kindLabels: Record<string, string> = {
  DESTINATION: 'destination điểm tham quan',
  RESTAURANT: 'restaurant nhà hàng',
  HOTEL: 'hotel khách sạn',
  FOOD: 'local food ẩm thực địa phương đặc sản',
};
function normalize(text: string) {
  return fold(text).trim().replace(/\s+/g, ' ');
}

const RESOLVED_CATALOG_CTE = `
with resolved_catalog as (
  select
    dr.id,
    dr.provider_id,
    case when sl.id is not null and pp.id is not null then sl.name else dr.name end as name,
    case when sl.id is not null and pp.id is not null then sl.kind else dr.kind end as kind,
    case when sl.id is not null and pp.id is not null then sl.region else dr.region end as region,
    case when sl.id is not null and pp.id is not null then sl.address else dr.address end as address,
    dr.lat,
    dr.lng,
    dr.categories,
    case
      when sl.id is not null and pp.id is not null then coalesce(
        case
          when sl.kind = 'HOTEL' then sl.indicative_nightly_price_vnd::bigint
          else (
            select min((elem->>'priceVnd')::bigint)
            from jsonb_array_elements(coalesce(sl.menu_items, '[]'::jsonb)) elem
          )
        end,
        dr.indicative_price
      )
      else dr.indicative_price
    end as indicative_price,
    case
      when sl.id is not null and pp.id is not null and sl.website_url is not null then sl.website_url
      else dr.website_url
    end as website_url,
    case
      when sl.id is not null and pp.id is not null and sl.phone is not null then sl.phone
      else dr.phone
    end as phone,
    dr.source_url,
    dr.fetched_at,
    case
      when sl.id is not null and pp.id is not null then sl.updated_at
      else dr.source_updated_at
    end as source_updated_at,
    case when pp.id is not null and sl.goong_match_choice='LINK_GOONG'
          then sl.linked_goong_place_id end as linked_goong_id,
    (sl.id is not null and pp.id is not null) as provider_override,
    sl.id as service_listing_id,
    sl.menu_items as menu_items,
    sl.photo_urls as photo_urls
  from discovery_records dr
  left join service_listings sl
    on sl.discovery_record_id = dr.id
   and sl.status = 'APPROVED'
   and sl.visibility = 'VISIBLE'
  left join provider_profiles pp
    on pp.id = sl.provider_profile_id
   and pp.status = 'APPROVED'
  where dr.eligible = true
    and (
      dr.provider_id not like 'provider:%'
      or (sl.id is not null and pp.id is not null and dr.provider_id = 'provider:' || sl.id::text)
    )
)`;

function record(row: Row) {
  const sourceUrl = safeWebsite(row.source_url);
  const fetchedAt = toIsoTimestamp(row.fetched_at);
  const updatedAt = toIsoTimestamp(row.source_updated_at);
  const evidence = sourceUrl
    ? [
        {
          sourceId: row.provider_id,
          url: sourceUrl,
          observedAt: fetchedAt,
        },
      ]
    : [];
  if (row.provider_override && row.service_listing_id && !row.provider_id.startsWith('provider:')) {
    const providerUrl = safeWebsite(row.website_url) ?? sourceUrl;
    if (providerUrl) {
      evidence.push({
        sourceId: `provider:${row.service_listing_id}`,
        url: providerUrl,
        observedAt: updatedAt ?? fetchedAt,
      });
    }
  }
  const cleanPhotos =
    row.provider_override && Array.isArray(row.photo_urls)
      ? row.photo_urls
          .map((u) => safeWebsite(u))
          .filter((u): u is string => u !== null && u.startsWith('https://'))
      : [];
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    region: row.region,
    address: row.address,
    lat: row.lat,
    lng: row.lng,
    categories: row.categories,
    indicativePrice: row.indicative_price === null ? null : String(row.indicative_price),
    rating: null,
    ingredientKnowledge: 'UNKNOWN',
    crossContactKnowledge: 'UNKNOWN',
    knownIngredients: [],
    knownAllergens: [],
    updatedAt,
    fetchedAt,
    freshness: 'UNKNOWN',
    evidence,
    websiteUrl: safeWebsite(row.website_url),
    phone: safePhone(row.phone),
    ...restaurantExtras(row),
    ...(row.provider_override
      ? {
          photoUrls: cleanPhotos,
          ...(row.kind === 'RESTAURANT'
            ? { menuItems: Array.isArray(row.menu_items) ? row.menu_items : [] }
            : {}),
        }
      : {}),
  };
}

@Injectable()
export class CatalogDiscoveryService {
  constructor(@Inject(Database) private readonly db: Database) {}
  async list(query: Record<string, unknown>) {
    const allowed = ['q', 'kind', 'region', 'priceLimit', 'excludedAllergens', 'page', 'pageSize'];
    if (
      Object.entries(query).some(
        ([k, v]) => !allowed.includes(k) || typeof v !== 'string' || v.length > 200,
      )
    )
      throw new BadRequestException('Invalid discovery filters.');
    const integer = (key: string, fallback: number, max: number) => {
      const value = query[key];
      if (value === undefined) return fallback;
      if (!/^\d+$/.test(String(value)) || Number(value) < 1 || Number(value) > max)
        throw new BadRequestException(`Invalid ${key}.`);
      return Number(value);
    };
    const page = integer('page', 1, 1000000),
      pageSize = integer('pageSize', 12, 100);
    const conditions = ['true'],
      values: unknown[] = [];
    const add = (sql: string, value: unknown) => {
      values.push(value);
      conditions.push(sql.replace('?', `$${values.length}`));
    };
    if (query.kind) {
      const kinds = String(query.kind).split(',');
      if (kinds.some((kind) => !['DESTINATION', 'FOOD', 'RESTAURANT', 'HOTEL'].includes(kind)))
        throw new BadRequestException('Invalid kind.');
      add('kind=any(?::text[])', kinds);
    }
    if (query.region) add('region=?', query.region);
    const search = query.q ? normalize(String(query.q)) : '';
    if (query.priceLimit !== undefined) {
      if (
        !/^\d+$/.test(String(query.priceLimit)) ||
        !Number.isSafeInteger(Number(query.priceLimit))
      )
        throw new BadRequestException('Invalid price limit.');
      add('indicative_price<=?::bigint', query.priceLimit);
    }
    // Imported catalog data has no ingredient or cross-contact evidence. Unknown cannot be a safe match.
    const excludedAllergens =
      typeof query.excludedAllergens === 'string'
        ? query.excludedAllergens
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean)
        : [];
    if (excludedAllergens.length > 0) conditions.push('false');
    const where = conditions.join(' and ');
    // Both statements must observe one snapshot: READ COMMITTED would let a concurrent commit
    // between them change eligibility, filter fields or provenance of the page rows.
    return this.db.transaction(async (client) => {
      await client.query('set transaction isolation level repeatable read, read only');
      const candidates = await client.query<{
        id: string;
        provider_id: string;
        source_url: string;
        categories: string[];
        kind: string;
        menu_items: unknown;
        provider_override: boolean;
        name: string;
        region: string;
        address: string;
      }>(
        `${RESOLVED_CATALOG_CTE}
         select id, provider_id, source_url, categories, kind, menu_items, provider_override, name, region, address
         from resolved_catalog
         where ${where}
         order by name collate "C", id`,
        values,
      );
      const validIds = candidates.rows
        .filter((row) => {
          if (safeWebsite(row.source_url) === null) return false;
          if (!search) return true;
          const menu =
            row.provider_override && row.kind === 'RESTAURANT' && Array.isArray(row.menu_items)
              ? row.menu_items.map((item) => (typeof item?.name === 'string' ? item.name : ''))
              : (curated.find(row)?.menu.map((item) => item.name) ?? []);
          return normalize(
            [
              row.name,
              row.region,
              row.address,
              kindLabels[row.kind],
              ...row.categories,
              ...menu,
            ].join(' '),
          ).includes(search);
        })
        .map((row) => row.id);
      const total = validIds.length;
      const pageIds = validIds.slice((page - 1) * pageSize, page * pageSize);
      if (pageIds.length === 0) return { items: [], total, page, pageSize };
      const rows = await client.query<Row>(
        `${RESOLVED_CATALOG_CTE}
         select * from resolved_catalog where id = any($1::uuid[]) order by name collate "C", id`,
        [pageIds],
      );
      return { items: rows.rows.map(record), total, page, pageSize };
    });
  }
  // Autocomplete already validates and limits the IDs. Resolve them in one snapshot.
  async resolveGoong(ids: string[]) {
    const matches = new Map<string, ReturnType<typeof record> | null>();
    if (!ids.length) return matches;
    const reviewed = curated.identities.filter((entry) => ids.includes(entry.goongId));
    const rows = await this.db.pool.query<Row & { linked_goong_id: string | null }>(
      `${RESOLVED_CATALOG_CTE}
       select * from resolved_catalog
       where provider_id = any($1::text[]) or linked_goong_id = any($2::text[])`,
      [[...ids.map((id) => 'goong:' + id), ...reviewed.map((entry) => entry.providerId)], ids],
    );
    for (const id of ids) {
      const eligible = rows.rows.filter(
        (row) =>
          safeWebsite(row.source_url) &&
          (row.provider_id === 'goong:' + id ||
            row.linked_goong_id === id ||
            reviewed.some(
              (entry) =>
                entry.id === row.id && entry.providerId === row.provider_id && entry.goongId === id,
            )),
      );
      const bases = eligible.filter((row) => !row.provider_id.startsWith('provider:'));
      const candidates = bases.length ? bases : eligible;
      if (candidates.length > 1) {
        Logger.warn(
          'Conflicting confirmed Goong identities. Suggestion withheld.',
          'CatalogDiscoveryService',
        );
        matches.set(id, null);
      } else if (candidates.length) matches.set(id, record(candidates[0]));
    }
    return matches;
  }
  async regions() {
    const rows = await this.db.pool.query<{ region: string; source_url: string }>(
      `${RESOLVED_CATALOG_CTE}
       select region, source_url from resolved_catalog group by region, source_url order by region collate "C"`,
    );
    const seen = new Set<string>();
    const items: string[] = [];
    for (const row of rows.rows) {
      if (safeWebsite(row.source_url) && !seen.has(row.region)) {
        seen.add(row.region);
        items.push(row.region);
      }
    }
    return { items };
  }
  async detail(id: string) {
    if (!isUuid(id)) throw new NotFoundException('Place not found.');
    const result = await this.db.pool.query<Row>(
      `${RESOLVED_CATALOG_CTE}
       select * from resolved_catalog where id=$1`,
      [id],
    );
    const row = result.rows[0];
    if (!row || !safeWebsite(row.source_url)) throw new NotFoundException('Place not found.');
    return record(row);
  }
  async contacts(id: string) {
    const p = await this.detail(id);
    return { recordId: p.id, website: p.websiteUrl, phone: p.phone, evidence: p.evidence };
  }
  async listEligibleForSearch(): Promise<NaturalDiscoveryRecord[]> {
    const result = await this.db.pool.query<Row>(
      `${RESOLVED_CATALOG_CTE}
       select * from resolved_catalog order by name collate "C", id`,
    );
    const items: NaturalDiscoveryRecord[] = [];
    for (const row of result.rows) {
      const sourceUrl = safeWebsite(row.source_url);
      if (!sourceUrl) continue;
      if (!(kinds as readonly string[]).includes(row.kind)) continue;
      const explicitTypes = row.categories.filter((c): c is PlaceType =>
        (placeTypes as readonly string[]).includes(c),
      );
      const parsedPrice =
        row.indicative_price !== null &&
        /^\d+$/.test(String(row.indicative_price)) &&
        Number.isSafeInteger(Number(row.indicative_price))
          ? Number(row.indicative_price)
          : undefined;
      const evidence = [
        {
          sourceId: row.provider_id,
          url: sourceUrl,
          title: row.provider_id.startsWith('curated:')
            ? 'Official catalog source'
            : row.provider_id.startsWith('provider:')
              ? 'Provider submitted listing'
              : 'Catalog source',
        },
      ];
      if (
        row.provider_override &&
        row.service_listing_id &&
        !row.provider_id.startsWith('provider:')
      ) {
        const providerUrl = safeWebsite(row.website_url) ?? sourceUrl;
        evidence.push({
          sourceId: `provider:${row.service_listing_id}`,
          url: providerUrl,
          title: 'Provider submitted listing',
        });
      }
      items.push({
        id: row.id,
        kind: row.kind as Kind,
        name: row.name,
        region: row.region,
        address: row.address,
        point: { lat: row.lat, lng: row.lng },
        ...(explicitTypes.length ? { providerTypes: explicitTypes } : {}),
        ...(parsedPrice !== undefined ? { priceVnd: parsedPrice } : {}),
        evidence,
        ingredientKnowledge: 'UNKNOWN',
        crossContactKnowledge: 'UNKNOWN',
      });
    }
    return items;
  }
}
