import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { Database } from '../database.js';
import { ROOT } from '../config.js';
const { fold, safeWebsite, safePhone } = createRequire(import.meta.url)(
  resolve(ROOT, 'apps/api/scripts/discovery-source.cjs'),
);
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
  fetched_at: Date;
  source_updated_at: Date | null;
};
function record(row: Row) {
  const sourceUrl = safeWebsite(row.source_url);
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
    updatedAt: row.source_updated_at,
    fetchedAt: row.fetched_at,
    freshness: 'UNKNOWN',
    evidence: sourceUrl
      ? [
          {
            sourceId: row.provider_id.startsWith('curated:')
              ? row.provider_id
              : `geoapify:${row.provider_id}`,
            url: sourceUrl,
            observedAt: row.fetched_at,
          },
        ]
      : [],
    websiteUrl: safeWebsite(row.website_url),
    phone: safePhone(row.phone),
  };
}
@Injectable()
export class DiscoveryService {
  constructor(private readonly db: Database) {}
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
    const conditions = ['eligible=true'],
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
    if (query.q) add('position(? in search_text)>0', fold(String(query.q).trim()));
    if (query.priceLimit !== undefined) {
      if (
        !/^\d+$/.test(String(query.priceLimit)) ||
        !Number.isSafeInteger(Number(query.priceLimit))
      )
        throw new BadRequestException('Invalid price limit.');
      add('indicative_price<=?', query.priceLimit);
    }
    // Imported OSM data has no ingredient or cross-contact evidence. Unknown cannot be a safe match.
    if (query.excludedAllergens) conditions.push('false');
    const where = conditions.join(' and ');
    const result = await this.db.pool.query(
      `with matches as (select * from discovery_records where ${where}),
      page as (select * from matches order by name collate "C", id limit $${values.length + 1} offset $${values.length + 2})
      select (select count(*)::int from matches) as total, coalesce((select json_agg(page order by page.name collate "C", page.id) from page),'[]'::json) as items`,
      [...values, pageSize, (page - 1) * pageSize],
    );
    // json_agg timestamps are strings, matching the public JSON contract.
    return { items: result.rows[0].items.map(record), total: result.rows[0].total, page, pageSize };
  }
  async regions() {
    return {
      items: (
        await this.db.pool.query(
          'select region from discovery_records where eligible=true group by region order by region collate "C"',
        )
      ).rows.map((r) => r.region),
    };
  }
  async detail(id: string) {
    if (!/^gp-[a-f0-9]{32}$/.test(id)) throw new NotFoundException('Place not found.');
    const result = await this.db.pool.query(
      'select * from discovery_records where id=$1 and eligible=true',
      [id],
    );
    if (!result.rows[0]) throw new NotFoundException('Place not found.');
    return record(result.rows[0]);
  }
  async contacts(id: string) {
    const p = await this.detail(id);
    return { recordId: p.id, website: p.websiteUrl, phone: p.phone, evidence: p.evidence };
  }
}
