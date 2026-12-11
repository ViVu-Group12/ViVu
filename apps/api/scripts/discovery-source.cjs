const { createHash } = require('node:crypto');
const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase();
function safeWebsite(value) {
  if (
    typeof value !== 'string' ||
    value.length > 2048 ||
    /\s/.test(value) ||
    [...value].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)
  )
    return null;
  try {
    const url = new URL(value);
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      !url.hostname.includes('.') ||
      /^(localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(
        url.hostname,
      )
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}
function safePhone(value) {
  if (typeof value !== 'string' || !/^\+?[\d ().-]+$/.test(value)) return null;
  const phone = value.replace(/[ ().-]/g, '');
  return /^\+?\d{7,15}$/.test(phone) ? phone : null;
}
function normalizePlace(feature, region, fetchedAt) {
  const p = feature?.properties,
    raw = p?.datasource?.raw || {};
  const name = p?.name || raw['name:vi'] || raw.name;
  const coords = feature?.geometry?.coordinates;
  if (
    p?.country_code?.toLowerCase() !== 'vn' ||
    p?.datasource?.sourcename !== 'openstreetmap' ||
    typeof p?.place_id !== 'string' ||
    !p.place_id ||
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
  return {
    id: 'gp-' + createHash('sha256').update(p.place_id).digest('hex').slice(0, 32),
    providerId: p.place_id,
    name: name.trim(),
    kind,
    region,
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
async function importRecords(pool, records) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('select pg_advisory_xact_lock(18407,33)');
    for (const p of records) {
      const sourceUrl = safeWebsite(p.sourceUrl);
      if (!sourceUrl) throw new Error('Catalog records require a valid public source URL.');
      await client.query(
        `insert into discovery_records
        (id,provider_id,name,kind,region,address,lat,lng,categories,indicative_price,website_url,phone,source_url,fetched_at,source_updated_at,eligible,search_text)
        values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
        on conflict(id) do update set name=excluded.name,kind=excluded.kind,region=excluded.region,address=excluded.address,lat=excluded.lat,lng=excluded.lng,categories=excluded.categories,indicative_price=excluded.indicative_price,website_url=excluded.website_url,phone=excluded.phone,source_url=excluded.source_url,fetched_at=excluded.fetched_at,source_updated_at=excluded.source_updated_at,eligible=excluded.eligible,search_text=excluded.search_text
        where discovery_records.fetched_at <= excluded.fetched_at`,
        [
          p.id,
          p.providerId,
          p.name,
          p.kind,
          p.region,
          p.address,
          p.lat,
          p.lng,
          p.categories,
          p.indicativePrice,
          safeWebsite(p.websiteUrl),
          safePhone(p.phone),
          sourceUrl,
          p.fetchedAt,
          p.updatedAt,
          p.eligible !== false,
          fold(`${p.name} ${p.region} ${p.address}`),
        ],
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
module.exports = { fold, safeWebsite, safePhone, normalizePlace, importRecords };
