import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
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
};

function record(row: Row) {
  const sourceUrl = safeWebsite(row.source_url);
  const fetchedAt = toIsoTimestamp(row.fetched_at);
  const updatedAt = toIsoTimestamp(row.source_updated_at);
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
    evidence: sourceUrl
      ? [
          {
            sourceId: row.provider_id,
            url: sourceUrl,
            observedAt: fetchedAt,
          },
        ]
      : [],
    websiteUrl: safeWebsite(row.website_url),
    phone: safePhone(row.phone),
  };
}

const LIVE_ELIGIBILITY_PREDICATE = `(discovery_records.eligible = true and (discovery_records.provider_id not like 'provider:%' or exists (select 1 from service_listings sl join provider_profiles pp on pp.id = sl.provider_profile_id where sl.discovery_record_id = discovery_records.id and pp.status = 'APPROVED' and sl.status = 'APPROVED' and sl.visibility = 'VISIBLE')))`;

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
    const conditions = [LIVE_ELIGIBILITY_PREDICATE],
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
    if (query.q) {
      const search = fold(String(query.q).trim());
      if (search) add('position(? in search_text)>0', search);
    }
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
      const candidates = await client.query<{ id: string; source_url: string }>(
        `select id, source_url from discovery_records where ${where} order by name collate "C", id`,
        values,
      );
      const validIds = candidates.rows
        .filter((row) => safeWebsite(row.source_url) !== null)
        .map((row) => row.id);
      const total = validIds.length;
      const pageIds = validIds.slice((page - 1) * pageSize, page * pageSize);
      if (pageIds.length === 0) return { items: [], total, page, pageSize };
      const rows = await client.query<Row>(
        'select * from discovery_records where id = any($1::uuid[]) order by name collate "C", id',
        [pageIds],
      );
      return { items: rows.rows.map(record), total, page, pageSize };
    });
  }
  async regions() {
    const rows = await this.db.pool.query<{ region: string; source_url: string }>(
      `select region, source_url from discovery_records where ${LIVE_ELIGIBILITY_PREDICATE} group by region, source_url order by region collate "C"`,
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
      `select * from discovery_records where id=$1 and ${LIVE_ELIGIBILITY_PREDICATE}`,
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
      `select * from discovery_records where ${LIVE_ELIGIBILITY_PREDICATE} order by name collate "C", id`,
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
      items.push({
        id: row.id,
        kind: row.kind as Kind,
        name: row.name,
        region: row.region,
        address: row.address,
        point: { lat: row.lat, lng: row.lng },
        ...(explicitTypes.length ? { providerTypes: explicitTypes } : {}),
        ...(parsedPrice !== undefined ? { priceVnd: parsedPrice } : {}),
        evidence: [
          {
            sourceId: row.provider_id,
            url: sourceUrl,
            title: row.provider_id.startsWith('curated:')
              ? 'Official catalog source'
              : row.provider_id.startsWith('provider:')
                ? 'Provider submitted listing'
                : 'Catalog source',
          },
        ],
        ingredientKnowledge: 'UNKNOWN',
        crossContactKnowledge: 'UNKNOWN',
      });
    }
    return items;
  }
}
