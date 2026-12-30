const { randomUUID } = require('node:crypto');
const { existsSync } = require('node:fs');
const { resolve } = require('node:path');

function createImporter({ fold, safeWebsite, safePhone, isUuid, deterministicUuid }) {
  function normalizePlace(feature, region, fetchedAt) {
    const p = feature?.properties,
      raw = p?.datasource?.raw || {};
    const name = p?.name || raw['name:vi'] || raw.name;
    const coords = feature?.geometry?.coordinates;
    if (
      p?.country_code?.toLowerCase() !== 'vn' ||
      p?.datasource?.sourcename !== 'openstreetmap' ||
      typeof p?.place_id !== 'string' ||
      !p.place_id.trim() ||
      typeof region !== 'string' ||
      !region.trim() ||
      typeof name !== 'string' ||
      !name.trim() ||
      name.length > 500 ||
      feature?.geometry?.type !== 'Point' ||
      !Array.isArray(coords) ||
      coords.length !== 2 ||
      !coords.every(Number.isFinite)
    )
      return null;
    const [lng, lat] = coords;
    if (lng < 102 || lng > 118 || lat < 8 || lat > 24) return null;
    const categories = Array.isArray(p.categories)
      ? p.categories.filter((v) => typeof v === 'string')
      : [];
    const kind = categories.some((c) => c.startsWith('accommodation'))
      ? 'HOTEL'
      : categories.some((c) => c.startsWith('catering'))
        ? 'RESTAURANT'
        : categories.some(
              (c) =>
                c.startsWith('tourism') ||
                c.startsWith('entertainment.museum') ||
                c.startsWith('natural'),
            )
          ? 'DESTINATION'
          : null;
    if (!kind) return null;
    const osmType = {
      n: 'node',
      w: 'way',
      r: 'relation',
      node: 'node',
      way: 'way',
      relation: 'relation',
    }[raw.osm_type];
    const sourceUrl =
      osmType && /^\d+$/.test(String(raw.osm_id))
        ? `https://www.openstreetmap.org/${osmType}/${raw.osm_id}`
        : 'https://www.openstreetmap.org/copyright';
    const providerId = `openstreetmap:${p.place_id.trim()}`;
    return {
      id: deterministicUuid(providerId),
      providerId,
      name: name.trim(),
      kind,
      region: region.trim(),
      address: typeof p.formatted === 'string' ? p.formatted : '',
      lat,
      lng,
      categories,
      indicativePrice: null,
      rating: null,
      websiteUrl: safeWebsite(
        p.website || p.contact?.website || raw.website || raw['contact:website'],
      ),
      phone: safePhone(p.phone || p.contact?.phone || raw.phone || raw['contact:phone']),
      sourceUrl,
      fetchedAt,
      updatedAt: null,
      eligible: true,
    };
  }

  async function importRecords(pool, records, { syncTrusted = false, menus } = {}) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('select pg_advisory_xact_lock(18407,33)');
      for (const p of records) {
        const sourceUrl = safeWebsite(p.sourceUrl);
        if (!sourceUrl) throw new Error('Catalog records require a valid public source URL.');
        const providerId = typeof p.providerId === 'string' ? p.providerId.trim() : '';
        if (!providerId) throw new Error('Catalog records require a non-empty providerId.');
        const region = typeof p.region === 'string' ? p.region.trim() : '';
        if (!region) throw new Error('Catalog records require a non-empty region.');
        const id = p.id === undefined || p.id === null ? randomUUID() : p.id;
        if (!isUuid(id)) throw new Error('Catalog record id must be a valid UUID.');
        await client.query(
          `insert into discovery_records
          (id,provider_id,name,kind,region,address,lat,lng,categories,indicative_price,website_url,phone,source_url,fetched_at,source_updated_at,eligible,search_text)
          values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
          on conflict(provider_id) do update set name=excluded.name,kind=excluded.kind,region=excluded.region,address=excluded.address,lat=excluded.lat,lng=excluded.lng,categories=excluded.categories,indicative_price=excluded.indicative_price,website_url=excluded.website_url,phone=excluded.phone,source_url=excluded.source_url,fetched_at=excluded.fetched_at,source_updated_at=excluded.source_updated_at,eligible=excluded.eligible,search_text=excluded.search_text
          where discovery_records.fetched_at <= excluded.fetched_at`,
          [
            id,
            providerId,
            p.name,
            p.kind,
            region,
            p.address,
            p.lat,
            p.lng,
            p.categories,
            p.indicativePrice,
            safeWebsite(p.websiteUrl),
            safePhone(p.phone),
            sourceUrl,
            p.fetchedAt,
            p.updatedAt ?? null,
            p.eligible !== false,
            fold(`${p.name} ${region} ${p.address}`),
          ],
        );
      }
      if (syncTrusted && menus) {
        // Full snapshot under the same transaction and lock as the POI publication.
        await client.query('delete from catalog_menu_profiles');
        await client.query(
          `insert into catalog_menu_profiles(import_key,provider_id,source_url,checked_at,menu,profile)
           select key,"providerId","sourceUrl","checkedAt",menu,profile
           from jsonb_to_recordset($1::jsonb) as rows(key text,"providerId" text,"sourceUrl" text,"checkedAt" date,menu jsonb,profile jsonb)`,
          [JSON.stringify(menus)],
        );
      }
      if (syncTrusted) {
        // Withdraw only retired trusted imports, preserving IDs and references.
        await client.query(
          `update discovery_records set eligible=false
           where 'vivu:trusted-poi'=any(categories)
             and not (provider_id=any($1::text[]))`,
          [records.map((record) => record.providerId)],
        );
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  return { normalizePlace, importRecords };
}

function loadValidation() {
  try {
    const validationPath = existsSync(
      resolve(__dirname, '../src/discovery/discovery-validation.ts'),
    )
      ? '../src/discovery/discovery-validation.ts'
      : '../dist/discovery/discovery-validation.js';
    return require(validationPath);
  } catch {
    return null;
  }
}

const validation = loadValidation();
module.exports = validation
  ? { ...validation, ...createImporter(validation), createImporter }
  : { createImporter };
