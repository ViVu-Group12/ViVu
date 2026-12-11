import { beforeAll, afterAll, beforeEach, describe, it, expect } from '@jest/globals';
import { createRequire } from 'node:module';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { Database } from '../src/database.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.js';
import { migrate } from '../src/migrations.js';
import { isolatedDatabase } from './db-helper.js';
const databaseDescribe = process.env.TEST_DATABASE_URL ? describe : describe.skip;
const { normalizePlace, safeWebsite, safePhone, importRecords } = createRequire(import.meta.url)(
  '../scripts/discovery-source.cjs',
);
const feature = (id: string, extra = {}) => ({
  geometry: { type: 'Point', coordinates: [105.85, 21.03] },
  properties: {
    place_id: id,
    name: 'Café Hà Nội',
    country_code: 'vn',
    categories: ['catering', 'catering.cafe'],
    formatted: 'Hà Nội, Vietnam',
    datasource: { sourcename: 'openstreetmap', raw: { osm_id: 123, osm_type: 'n' } },
    ...extra,
  },
});
it('normalizes actual source data without inventing price, rating or verification time', () => {
  const p = normalizePlace(feature('one'), 'Hà Nội', '2026-11-26T00:00:00.000Z');
  expect(p).toMatchObject({
    name: 'Café Hà Nội',
    kind: 'RESTAURANT',
    lat: 21.03,
    lng: 105.85,
    region: 'Hà Nội',
    indicativePrice: null,
    rating: null,
    updatedAt: null,
    websiteUrl: null,
    sourceUrl: 'https://www.openstreetmap.org/node/123',
  });
  expect(normalizePlace(feature('one'), 'Hà Nội', '2026-11-27T00:00:00Z').id).toBe(p.id);
  expect(normalizePlace(feature('two', { country_code: 'us' }), 'Hà Nội', '2026-11-26')).toBeNull();
  expect(normalizePlace(feature('two', { name: undefined }), 'Hà Nội', '2026-11-26')).toBeNull();
  const invalid = feature('two');
  invalid.geometry.coordinates = [NaN, 200];
  expect(normalizePlace(invalid, 'Hà Nội', '2026-11-26')).toBeNull();
});
it('rejects unsafe website schemes, credentials and malformed phone numbers', () => {
  for (const url of [
    'javascript:alert(1)',
    'data:text/html,hello',
    'https://user:pw@example.com',
    'https://localhost',
    'https://example.com\n',
  ])
    expect(safeWebsite(url)).toBeNull();
  expect(safeWebsite('https://example.com/contact')).toBe('https://example.com/contact');
  expect(safePhone('+84 (24) 1234-5678')).toBe('+842412345678');
  for (const phone of ['call me', '123', '+84;123456789', '1234567890123456'])
    expect(safePhone(phone)).toBeNull();
});
databaseDescribe('Source-backed discovery HTTP', () => {
  let fixture: Awaited<ReturnType<typeof isolatedDatabase>>, app: INestApplication, base: string;
  beforeAll(async () => {
    fixture = await isolatedDatabase();
    await migrate(fixture.pool);
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Database)
      .useValue({ pool: fixture.pool })
      .compile();
    app = module.createNestApplication({ logger: false, bodyParser: false });
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    base = await app.getUrl();
  });
  afterAll(async () => {
    await app?.close();
    await fixture?.close();
  });
  beforeEach(async () => {
    await fixture.pool.query('truncate discovery_records');
    const records = Array.from({ length: 5 }, (_, i) => ({
      ...normalizePlace(
        feature(String(i), { name: `Café Hà Nội ${i}` }),
        'Hà Nội',
        '2026-11-26T00:00:00Z',
      ),
      indicativePrice: i === 0 ? '50000' : null,
      websiteUrl: i === 0 ? 'https://example.com/' : 'javascript:alert(1)',
      phone: i === 0 ? '+842412345678' : null,
    }));
    records.push({ ...records[0], id: 'unavailable', providerId: 'unavailable', eligible: false });
    await importRecords(fixture.pool, records);
  });
  const get = (path: string) => fetch(`${base}/api/v1/discovery${path}`);
  it('serves stable source-backed pages publicly, filters accents, excludes unavailable and unknown-price records', async () => {
    const regions = await get('/regions');
    expect(regions.status).toBe(200);
    expect(await regions.json()).toEqual({ items: ['Hà Nội'] });
    const first = await (await get('/records?q=cafe%20ha%20noi&pageSize=2')).json();
    const second = await (await get('/records?page=2&pageSize=2')).json();
    expect(first.total).toBe(5);
    expect(first.items).toHaveLength(2);
    expect(
      second.items
        .map((p: any) => p.id)
        .some((id: string) => first.items.some((p: any) => p.id === id)),
    ).toBe(false);
    expect(first.items[0].ingredientKnowledge).toBe('UNKNOWN');
    expect((await (await get('/records?priceLimit=50000')).json()).total).toBe(1);
    expect((await (await get('/records?kind=HOTEL')).json()).total).toBe(0);
    expect((await (await get('/records?kind=HOTEL,RESTAURANT')).json()).total).toBe(5);
    expect((await (await get('/records?region=Hu%E1%BA%BF')).json()).total).toBe(0);
    expect((await (await get('/records?excludedAllergens=peanut')).json()).total).toBe(0);
    for (const query of [
      'page=0',
      'pageSize=101',
      'kind=BOGUS',
      'priceLimit=-1',
      'page=abc',
      'q[x]=x',
    ])
      expect((await get('/records?' + query)).status).toBe(400);
    expect((await get('/unavailable')).status).toBe(404);
  });
  it('rejects invalid provenance on import and never returns invalid stored evidence links', async () => {
    const existing = normalizePlace(feature('0'), 'Hà Nội', '2026-11-26T00:00:00Z');
    await expect(
      importRecords(fixture.pool, [{ ...existing, sourceUrl: 'ftp://example.com/source' }]),
    ).rejects.toThrow('valid public source URL');
    const before = await (await get('/' + existing.id)).json();
    expect(before.evidence).toHaveLength(1);

    await fixture.pool.query('update discovery_records set source_url=$1 where id=$2', [
      'ftp://example.com/source',
      existing.id,
    ]);
    const after = await (await get('/' + existing.id)).json();
    expect(after.evidence).toEqual([]);
  });
  it('reimports by stable ID without duplicates, and returns only safe external contacts', async () => {
    const p = normalizePlace(
      feature('0', { name: 'Updated name' }),
      'Hà Nội',
      '2026-11-27T00:00:00Z',
    );
    await importRecords(fixture.pool, [p, p]);
    expect((await fixture.pool.query('select count(*) from discovery_records')).rows[0].count).toBe(
      '6',
    );
    const detail = await (await get('/' + p.id)).json();
    expect(detail.name).toBe('Updated name');
    const unsafe = normalizePlace(feature('1'), 'Hà Nội', '2026-11-26T00:00:00Z');
    expect(await (await get('/' + unsafe.id + '/contacts')).json()).toMatchObject({
      website: null,
      phone: null,
    });
    const safe = normalizePlace(feature('2'), 'Hà Nội', '2026-11-26T00:00:00Z');
    await fixture.pool.query('update discovery_records set website_url=$1, phone=$2 where id=$3', [
      'https://example.com/',
      '+84 24 1234 5678',
      safe.id,
    ]);
    expect(await (await get('/' + safe.id + '/contacts')).json()).toMatchObject({
      website: 'https://example.com/',
      phone: '+842412345678',
    });
  });
});
