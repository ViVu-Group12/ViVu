import { indexRestaurants } from '../src/discovery/curated-restaurants.js';
import { readFileSync } from 'node:fs';
import 'reflect-metadata';
import { beforeAll, afterAll, beforeEach, describe, it, expect, jest } from '@jest/globals';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { ROOT } from '../src/config.js';
import { Database } from '../src/database.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.js';
import { migrate } from '../src/migrations.js';
import { SessionGuard } from '../src/auth.js';
import { SessionService, unauthorized } from '../src/accounts/sessions.js';
import { RateLimiter } from '../src/accounts/rate-limit.js';
import { AccountError } from '../src/accounts/errors.js';
import { CatalogDiscoveryController } from '../src/discovery/catalog-discovery.controller.js';
import { DiscoveryRequestGuard } from '../src/discovery/discovery-request.guard.js';
import { CatalogDiscoveryService } from '../src/discovery/catalog-discovery.service.js';
import * as discoveryValidation from '../src/discovery/discovery-validation.js';
import {
  deterministicUuid,
  isUuid,
  safePhone,
  safeWebsite,
} from '../src/discovery/discovery-validation.js';
import { isolatedDatabase } from './db-helper.js';

const databaseDescribe = process.env.TEST_DATABASE_URL ? describe : describe.skip;
const requireCjs = createRequire(import.meta.url);
const { createImporter } = requireCjs('../scripts/discovery-source.cjs');
const { normalizePlace, importRecords } = createImporter(discoveryValidation);
const catalogPlaces = requireCjs('../scripts/catalog-places.json');

it('US009 attaches curated menus by UUID and only resolves confirmed venue identities', () => {
  const venue = {
    id: 'venue',
    providerId: 'curated:venue',
    goongId: 'goong-id',
    menu: [{ name: 'Dish' }],
    photoUrls: [],
  };
  const index = indexRestaurants([
    { ...venue, locationMatch: 'VENUE' },
    { ...venue, id: 'address', locationMatch: 'ADDRESS' },
    { ...venue, id: 'missing', locationMatch: 'UNRESOLVED' },
  ]);
  expect(index.identities).toEqual([
    { id: venue.id, providerId: venue.providerId, goongId: venue.goongId },
  ]);
  const row = { id: 'address', provider_id: venue.providerId, kind: 'RESTAURANT' };
  expect(index.find(row)?.menu).toEqual(venue.menu);
  expect(index.find({ ...row, id: 'missing' })).toBeUndefined();
  expect(index.find({ ...row, provider_id: 'curated:other' })).toBeUndefined();
  expect(index.find({ ...row, provider_override: true })).toBeUndefined();
});

it('US009-AC18 ships 20 distinct catalog JPEGs without inline or temporary images', () => {
  const venues: { id: string; providerId: string; photoUrls: string[] }[] = requireCjs(
    '../scripts/hanoi-restaurants.json',
  );
  expect(venues).toHaveLength(20);
  expect(new Set(venues.map((v) => v.providerId)).size).toBe(20);
  expect(new Set(venues.map((v) => v.id)).size).toBe(20);
  expect(new Set(venues.flatMap((v) => v.photoUrls)).size).toBe(20);
  expect(JSON.stringify(venues)).not.toMatch(/data:image|googleusercontent|\/9j\//i);
  for (const venue of venues) {
    expect(isUuid(venue.id)).toBe(true);
    expect(venue.photoUrls).toHaveLength(1);
    const [path] = venue.photoUrls;
    expect(path).toMatch(/^\/catalog\/[a-z0-9]+(?:-[a-z0-9]+)*\.jpg$/);
    const jpeg = readFileSync(new URL('../../web/public' + path, import.meta.url));
    expect(jpeg.length).toBeLessThanOrEqual(102400);
    expect(jpeg.readUInt16BE(0)).toBe(0xffd8);
    expect(jpeg.readUInt16BE(jpeg.length - 2)).toBe(0xffd9);
  }
});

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

it('normalizes actual source data with deterministic UUIDs without inventing price, rating or verification time', () => {
  const p = normalizePlace(feature('one'), 'Hà Nội', '2026-11-26T00:00:00.000Z');
  expect(isUuid(p.id)).toBe(true);
  expect(p).toMatchObject({
    providerId: 'openstreetmap:one',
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
  expect(normalizePlace(feature('one'), '   ', '2026-11-26')).toBeNull();
  expect(normalizePlace(feature('two', { country_code: 'us' }), 'Hà Nội', '2026-11-26')).toBeNull();
  expect(normalizePlace(feature('two', { name: undefined }), 'Hà Nội', '2026-11-26')).toBeNull();
  const invalid = feature('two');
  invalid.geometry.coordinates = [NaN, 200];
  expect(normalizePlace(invalid, 'Hà Nội', '2026-11-26')).toBeNull();
});

it('rejects unsafe website schemes, localhost subdomains, loopback/private hosts, credentials and malformed phone numbers', () => {
  for (const url of [
    'javascript:alert(1)',
    'data:text/html,hello',
    'ftp://example.com/file',
    'https://user:pw@example.com',
    'https://localhost',
    'http://evil.localhost/test',
    'https://sub.evil.localhost:8080/path',
    'http://evil.localhost./test',
    'http://127.0.0.1/internal',
    'http://10.0.0.1/internal',
    'http://192.168.1.1/internal',
    'http://169.254.169.254/latest',
    'http://172.16.0.1/internal',
    'http://[::1]/internal',
    'https://example.com\n',
  ])
    expect(safeWebsite(url)).toBeNull();
  expect(safeWebsite('https://example.com/contact')).toBe('https://example.com/contact');
  expect(safePhone('+84 (24) 1234-5678')).toBe('+842412345678');
  for (const phone of ['call me', '123', '+84;123456789', '1234567890123456'])
    expect(safePhone(phone)).toBeNull();
});

describe('Discovery authentication and IP rate limiting boundary', () => {
  const validToken = 'd'.repeat(43);
  const validHeaders = { Cookie: `vivu.sid=${validToken}` };
  const recordId = 'c33a0000-0000-4000-8000-000000000001';
  const quotaCalls: { group: string; client: string }[] = [];
  let blockedBucket: string | undefined;
  let dbQuery: jest.Mock;
  let app: INestApplication;
  let origin: string;
  const originalSecret = process.env.AUTH_SECRET;

  beforeAll(async () => {
    process.env.AUTH_SECRET = 'discovery-http-test-secret-longer-than-32-chars';
    dbQuery = jest.fn(async () => ({ rows: [] }));
    const module = await Test.createTestingModule({
      controllers: [CatalogDiscoveryController],
      providers: [
        CatalogDiscoveryService,
        SessionGuard,
        DiscoveryRequestGuard,
        { provide: Database, useValue: { pool: { query: dbQuery } } },
        {
          provide: RateLimiter,
          useValue: {
            async check(group: string, client: string) {
              quotaCalls.push({ group, client });
              if (group === blockedBucket)
                throw new AccountError(429, 'RATE_LIMITED', 'Too many requests.', undefined, 45);
            },
          },
        },
        {
          provide: SessionService,
          useValue: {
            current: async (token?: string) => {
              if (token !== validToken) throw unauthorized();
              return { id: 'traveler-1', role: 'TRAVELER' };
            },
          },
        },
      ],
    }).compile();
    app = module.createNestApplication({ logger: false, bodyParser: false });
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    origin = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
    if (originalSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = originalSecret;
  });

  beforeEach(() => {
    quotaCalls.length = 0;
    blockedBucket = undefined;
    dbQuery.mockClear();
  });

  it('denies anonymous and invalid sessions with 401 before rate-limit or database work', async () => {
    for (const path of [
      '/api/v1/discovery/records',
      '/api/v1/discovery/regions',
      `/api/v1/discovery/${recordId}`,
      `/api/v1/discovery/${recordId}/contacts`,
    ]) {
      for (const headers of [
        {},
        { Cookie: 'vivu.sid=short' },
        { Cookie: `vivu.sid=${'x'.repeat(43)}` },
      ]) {
        const response = await fetch(`${origin}${path}`, { headers });
        expect(response.status).toBe(401);
      }
    }
    expect(quotaCalls).toEqual([]);
    expect(dbQuery).not.toHaveBeenCalled();
  });

  it.each(['discoveryCatalogSearchIp', 'discoveryDetailIp'])(
    'enforces %s IP rate limiting before querying discovery_records and ignores spoofed X-Forwarded-For',
    async (group) => {
      blockedBucket = group;
      const path =
        group === 'discoveryDetailIp'
          ? `/api/v1/discovery/${recordId}`
          : '/api/v1/discovery/records';
      const response = await fetch(`${origin}${path}`, {
        headers: { ...validHeaders, 'X-Forwarded-For': '203.0.113.55' },
      });
      expect(response.status).toBe(429);
      expect(response.headers.get('retry-after')).toBe('45');
      expect(dbQuery).not.toHaveBeenCalled();
      expect(quotaCalls).toHaveLength(1);
      expect(quotaCalls[0].group).toBe(group);
      expect(quotaCalls[0].client).not.toContain('203.0.113.55');
    },
  );
});

databaseDescribe('Source-backed discovery HTTP (PostgreSQL)', () => {
  let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
  let app: INestApplication;
  let base: string;
  let sessionCookie: string;
  let expiredCookie: string;
  let revokedCookie: string;
  const ineligibleId = 'c33a0000-0000-4000-8000-0000000000ff';
  const digest = (token: string) => createHash('sha256').update(token).digest('hex');

  beforeAll(async () => {
    fixture = await isolatedDatabase();
    await migrate(fixture.pool);
    const db = new Database(fixture.pool);
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Database)
      .useValue({ pool: fixture.pool, transaction: db.transaction.bind(db) })
      .compile();
    app = module.createNestApplication({ logger: false, bodyParser: false });
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    base = await app.getUrl();

    const userId = (
      await fixture.pool.query(
        `insert into users(email,display_name,password_hash,email_verified_at,auth_method,role)
         values('discovery-tester@example.com','Discovery Tester','hash',now(),'password','TRAVELER')
         returning id`,
      )
    ).rows[0].id;
    const activeToken = randomBytes(32).toString('base64url');
    const expiredToken = randomBytes(32).toString('base64url');
    const revokedToken = randomBytes(32).toString('base64url');
    await fixture.pool.query(
      `insert into sessions(user_id,token_hash,expires_at,revoked_at) values
       ($1,$2,now()+interval '1 day',null),
       ($1,$3,now()-interval '1 minute',null),
       ($1,$4,now()+interval '1 day',now())`,
      [userId, digest(activeToken), digest(expiredToken), digest(revokedToken)],
    );
    sessionCookie = `vivu.sid=${activeToken}`;
    expiredCookie = `vivu.sid=${expiredToken}`;
    revokedCookie = `vivu.sid=${revokedToken}`;
  });

  afterAll(async () => {
    await app?.close();
    await fixture?.close();
  });

  beforeEach(async () => {
    await fixture.pool.query('truncate discovery_records, auth_rate_limits cascade');
    const records = Array.from({ length: 5 }, (_, i) => ({
      ...normalizePlace(
        feature(String(i), { name: `Café Hà Nội ${i}` }),
        'Hà Nội',
        '2026-11-26T00:00:00Z',
      ),
      indicativePrice: i === 0 ? '50000' : i === 4 ? '0' : null,
      websiteUrl: i === 0 ? 'https://example.com/' : 'javascript:alert(1)',
      phone: i === 0 ? '+842412345678' : null,
      updatedAt: i === 0 ? '2026-01-22T00:00:00+07:00' : null,
    }));
    records.push({
      ...records[0],
      id: ineligibleId,
      providerId: 'curated:unavailable-place',
      name: 'Unavailable Venue',
      websiteUrl: 'https://hidden.example.com/',
      phone: '+842499999999',
      eligible: false,
    });
    await importRecords(fixture.pool, records);
  });

  const get = (path: string, cookie: string | null = sessionCookie) =>
    fetch(`${base}/api/v1/discovery${path}`, cookie ? { headers: { Cookie: cookie } } : undefined);

  it('US009 resolves beyond the first page without guessing curated slugs or exposing withdrawn records', async () => {
    const service = app.get(CatalogDiscoveryService);
    const { rows } = await fixture.pool.query(
      "update discovery_records set provider_id='goong:last',categories=array['Đặc biệt'] where provider_id='openstreetmap:4' returning id",
    );
    const page = await service.list({ q: '  dac   BIET ' });
    expect(page.items.map((item) => item.id)).toEqual([rows[0].id]);
    expect((await service.list({ pageSize: '1' })).items[0].id).not.toBe(rows[0].id);
    expect((await service.resolveGoong(['last'])).get('last')).toMatchObject({ id: rows[0].id });
    await fixture.pool.query(
      "update discovery_records set provider_id='curated:last' where id=$1",
      [rows[0].id],
    );
    expect((await service.resolveGoong(['last', 'unavailable-place'])).size).toBe(0);
    await fixture.pool.query(
      "update discovery_records set provider_id='goong:last', eligible=false where id=$1",
      [rows[0].id],
    );
    expect((await service.resolveGoong(['last'])).size).toBe(0);
  });

  it('rejects missing, invalid, expired and revoked sessions on all catalog endpoints', async () => {
    const validId = normalizePlace(feature('0'), 'Hà Nội', '2026-11-26T00:00:00Z').id;
    for (const path of ['/regions', '/records', `/${validId}`, `/${validId}/contacts`]) {
      expect((await get(path, null)).status).toBe(401);
      expect((await get(path, `vivu.sid=${'z'.repeat(43)}`)).status).toBe(401);
      expect((await get(path, expiredCookie)).status).toBe(401);
      expect((await get(path, revokedCookie)).status).toBe(401);
    }
  });

  it('serves authenticated pages, filters accents, handles blank excludedAllergens, checks price boundaries, and hides ineligible UUID details/contacts', async () => {
    const regions = await get('/regions');
    expect(regions.status).toBe(200);
    expect(await regions.json()).toEqual({ items: ['Hà Nội'] });

    const first = await (await get('/records?q=cafe%20ha%20noi&pageSize=2')).json();
    const second = await (await get('/records?page=2&pageSize=2')).json();
    expect(first.total).toBe(5);
    expect(first.items).toHaveLength(2);
    expect(
      second.items
        .map((p: { id: string }) => p.id)
        .some((id: string) => first.items.some((p: { id: string }) => p.id === id)),
    ).toBe(false);
    expect(first.items[0].ingredientKnowledge).toBe('UNKNOWN');
    expect(first.items[0].evidence[0].sourceId).toBe('openstreetmap:0');

    // Consistent ISO-8601 timestamps between list and detail
    const detail0 = await (await get(`/${first.items[0].id}`)).json();
    expect(first.items[0].updatedAt).toBe('2026-01-21T17:00:00.000Z');
    expect(detail0.updatedAt).toBe('2026-01-21T17:00:00.000Z');
    expect(first.items[0].fetchedAt).toBe(detail0.fetchedAt);
    expect(first.items[0].evidence[0].observedAt).toBe(detail0.evidence[0].observedAt);

    // Price boundaries: limit (50000), limit - 1 (49999), 0, and unsafe integer
    expect((await (await get('/records?priceLimit=50000')).json()).total).toBe(2);
    expect((await (await get('/records?priceLimit=49999')).json()).total).toBe(1);
    const zeroPrice = await (await get('/records?priceLimit=0')).json();
    expect(zeroPrice.total).toBe(1);
    expect(zeroPrice.items[0].indicativePrice).toBe('0');
    expect((await get('/records?priceLimit=9007199254740992')).status).toBe(400);

    // Kind, region, and excludedAllergens (including blank whitespace trimming)
    expect((await (await get('/records?kind=HOTEL')).json()).total).toBe(0);
    expect((await (await get('/records?kind=HOTEL,RESTAURANT')).json()).total).toBe(5);
    expect((await (await get('/records?region=Hu%E1%BA%BF')).json()).total).toBe(0);
    expect((await (await get('/records?excludedAllergens=peanut')).json()).total).toBe(0);
    expect((await (await get('/records?excludedAllergens=%20%20')).json()).total).toBe(5);
    expect((await (await get('/records?excludedAllergens=%20,%20')).json()).total).toBe(5);

    for (const query of [
      'page=0',
      'pageSize=101',
      'kind=BOGUS',
      'priceLimit=-1',
      'page=abc',
      'q[x]=x',
    ])
      expect((await get('/records?' + query)).status).toBe(400);

    // Valid UUID ineligible fixture must be denied by eligible=true on both detail and contacts
    expect((await get(`/${ineligibleId}`)).status).toBe(404);
    expect((await get(`/${ineligibleId}/contacts`)).status).toBe(404);
    // Non-UUID and legacy gp- IDs also return 404
    expect((await get('/unavailable')).status).toBe(404);
    expect((await get('/gp-c33a0000000000000000000000000001')).status).toBe(404);

    // Non-GET write attempts return 404
    const originHeader = process.env.APP_ORIGIN ?? 'http://127.0.0.1:5173';
    for (const method of ['POST', 'PATCH', 'DELETE']) {
      const response = await fetch(`${base}/api/v1/discovery/records`, {
        method,
        headers: {
          Cookie: sessionCookie,
          Origin: originHeader,
          'X-Vivu-Request': '1',
          'Content-Type': 'application/json',
        },
        body: method === 'DELETE' ? undefined : '{}',
      });
      expect(response.status).toBe(404);
    }
  });

  it('enforces DB invariants and excludes provenance-invalid rows before counts, pagination, regions and detail/contacts', async () => {
    const existing = normalizePlace(feature('0'), 'Hà Nội', '2026-11-26T00:00:00Z');
    await expect(
      importRecords(fixture.pool, [{ ...existing, sourceUrl: 'ftp://example.com/source' }]),
    ).rejects.toThrow('valid public source URL');
    await expect(
      importRecords(fixture.pool, [{ ...existing, sourceUrl: 'http://evil.localhost/source' }]),
    ).rejects.toThrow('valid public source URL');
    await expect(importRecords(fixture.pool, [{ ...existing, region: '   ' }])).rejects.toThrow(
      'non-empty region',
    );
    await expect(importRecords(fixture.pool, [{ ...existing, providerId: '   ' }])).rejects.toThrow(
      'non-empty providerId',
    );

    // DB CHECK constraints reject bad source_url, empty region, and empty provider_id directly
    await expect(
      fixture.pool.query('update discovery_records set source_url=$1 where id=$2', [
        'ftp://bad.example/file',
        existing.id,
      ]),
    ).rejects.toMatchObject({ code: '23514' });
    await expect(
      fixture.pool.query('update discovery_records set region=$1 where id=$2', [
        '   ',
        existing.id,
      ]),
    ).rejects.toMatchObject({ code: '23514' });
    await expect(
      fixture.pool.query('update discovery_records set provider_id=$1 where id=$2', [
        '   ',
        existing.id,
      ]),
    ).rejects.toMatchObject({ code: '23514' });

    // A row with http:// host failing safeWebsite (e.g. *.localhost) is excluded BEFORE counts/pagination/regions/detail
    const badRegionId = randomUUID();
    await fixture.pool.query(
      `insert into discovery_records
       (id,provider_id,name,kind,region,address,lat,lng,categories,indicative_price,website_url,phone,source_url,fetched_at,source_updated_at,eligible,search_text)
       values($1,'curated:bad-host','Bad Host Place','HOTEL','Phú Quốc','Phú Quốc',10.2,103.9,'{}',null,null,null,'http://evil.localhost/source',now(),null,true,'bad host place phu quoc')`,
      [badRegionId],
    );
    const listPage1 = await (await get('/records?page=1&pageSize=2')).json();
    expect(listPage1.total).toBe(5);
    expect(listPage1.items).toHaveLength(2);
    expect(
      listPage1.items.every((item: { evidence: unknown[] }) => item.evidence.length === 1),
    ).toBe(true);
    expect(await (await get('/regions')).json()).toEqual({ items: ['Hà Nội'] });
    expect((await get(`/${badRegionId}`)).status).toBe(404);
    expect((await get(`/${badRegionId}/contacts`)).status).toBe(404);
  });

  describe('list snapshot consistency when a record changes between list reads', () => {
    const raceId = 'c33a0000-0000-4000-8000-0000000000aa';
    const query = { region: 'Da Nang', priceLimit: '100' };

    type Queryable = { query: (sql: string, params?: unknown[]) => Promise<unknown> };

    // Runs `mutate` as a separately committed statement right after the first list read of
    // discovery_records, whether the service reads through the pool or a transaction client.
    function interleavedDatabase(mutate: () => Promise<unknown>) {
      const real = new Database(fixture.pool);
      const state = { mutated: false };
      const intercept = (target: Queryable) => async (sql: string, params?: unknown[]) => {
        const answer = await target.query(sql, params);
        if (!state.mutated && sql.includes('discovery_records')) {
          state.mutated = true;
          await mutate();
        }
        return answer;
      };
      const database = {
        pool: { query: intercept(fixture.pool as unknown as Queryable) },
        transaction: <T>(work: (client: PoolClient) => Promise<T>) =>
          real.transaction((client) =>
            work(
              new Proxy(client, {
                get: (target, key) =>
                  key === 'query'
                    ? intercept(target as unknown as Queryable)
                    : Reflect.get(target, key, target),
              }),
            ),
          ),
      } as unknown as Database;
      return { database, state };
    }

    beforeEach(async () => {
      await fixture.pool.query(
        `insert into discovery_records
         (id,provider_id,name,kind,region,address,lat,lng,categories,indicative_price,source_url,fetched_at,eligible,search_text)
         values($1,'audit:race','Original place','DESTINATION','Da Nang','A',16,108,'{}',50,'https://example.com/source',now(),true,'original place da nang')`,
        [raceId],
      );
    });

    it.each([
      ['hidden (and renamed)', "eligible=false, name='Hidden rename'"],
      ['moved out of the region filter', "region='Other region'"],
      ['priced above the price limit', 'indicative_price=90000'],
      ['given an invalid source URL', "source_url='http://evil.localhost/private'"],
      [
        'hidden, moved, repriced and given an invalid source together',
        "eligible=false, region='Other region', indicative_price=90000, source_url='http://evil.localhost/private'",
      ],
    ])(
      'returns either the start snapshot or a fully re-checked state when a record is %s',
      async (_label, change) => {
        const snapshot = await new CatalogDiscoveryService(new Database(fixture.pool)).list(query);
        expect(snapshot.total).toBe(1);
        expect(snapshot.items).toHaveLength(1);
        expect(snapshot.items[0]).toMatchObject({
          id: raceId,
          name: 'Original place',
          region: 'Da Nang',
          indicativePrice: '50',
          evidence: [{ url: 'https://example.com/source' }],
        });

        const { database, state } = interleavedDatabase(() =>
          fixture.pool.query(`update discovery_records set ${change} where id=$1`, [raceId]),
        );
        const response = await new CatalogDiscoveryService(database).list(query);
        expect(state.mutated).toBe(true);
        const fresh = { items: [], total: 0, page: 1, pageSize: 12 };
        // Any mix of the two states (e.g. snapshot total with mutated row data) is a failure.
        expect([JSON.stringify(snapshot), JSON.stringify(fresh)]).toContain(
          JSON.stringify(response),
        );
        // After the request, the change is fully re-checked.
        expect(await new CatalogDiscoveryService(new Database(fixture.pool)).list(query)).toEqual(
          fresh,
        );
      },
    );

    it('keeps total, order and page slices from one snapshot when a provenance change would shift pages', async () => {
      const ids = ['c33a0000-0000-4000-8000-0000000000ab', 'c33a0000-0000-4000-8000-0000000000ac'];
      for (const [index, id] of ids.entries())
        await fixture.pool.query(
          `insert into discovery_records
           (id,provider_id,name,kind,region,address,lat,lng,categories,indicative_price,source_url,fetched_at,eligible,search_text)
           values($1,$2,$3,'DESTINATION','Da Nang','A',16,108,'{}',60,'https://example.com/source',now(),true,'race place')`,
          [id, `audit:race-${index}`, `Place ${index}`],
        );
      const paged = { ...query, pageSize: '1', page: '2' };
      const snapshot = await new CatalogDiscoveryService(new Database(fixture.pool)).list(paged);
      expect(snapshot.total).toBe(3);
      expect(snapshot.items.map((item) => item.name)).toEqual(['Place 0']);

      const { database } = interleavedDatabase(() =>
        fixture.pool.query(
          `update discovery_records set source_url='http://evil.localhost/private', name='Place 0 renamed' where id=$1`,
          [ids[0]],
        ),
      );
      expect(await new CatalogDiscoveryService(database).list(paged)).toEqual(snapshot);
      const after = await new CatalogDiscoveryService(new Database(fixture.pool)).list(paged);
      expect(after.total).toBe(2);
      expect(after.items.map((item) => item.name)).toEqual(['Place 1']);
    });
  });

  it('preserves stable UUID identity when upserting by provider_id, supports 64-bit bigint prices, and returns only safe external contacts', async () => {
    const original = normalizePlace(feature('0'), 'Hà Nội', '2026-11-26T00:00:00Z');
    const updated = {
      ...normalizePlace(feature('0', { name: 'Updated name' }), 'Hà Nội', '2026-11-27T00:00:00Z'),
      id: randomUUID(), // Different incoming UUID for the same provider_id must NOT overwrite stored PK
      indicativePrice: '9007199254740993', // Exceeds Number.MAX_SAFE_INTEGER
    };
    await importRecords(fixture.pool, [updated, updated]);
    expect((await fixture.pool.query('select count(*) from discovery_records')).rows[0].count).toBe(
      '6',
    );
    const detail = await (await get('/' + original.id)).json();
    expect(detail.id).toBe(original.id);
    expect(detail.name).toBe('Updated name');
    expect(detail.indicativePrice).toBe('9007199254740993');
    expect((await get('/' + updated.id)).status).toBe(404);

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

  it('US009-AC18 seeds 17 located restaurants twice without importing unresolved locations', async () => {
    const { places } = requireCjs('../scripts/seed-catalog.cjs');
    const venues = requireCjs('../scripts/hanoi-restaurants.json') as {
      id: string;
      locationMatch: string;
      goongId?: string;
      photoUrls: string[];
    }[];
    const matched = venues.filter((v) => v.locationMatch === 'VENUE');
    expect(matched).toHaveLength(6);
    expect(new Set(matched.map((v) => v.goongId).filter(Boolean)).size).toBe(6);
    expect(venues.every((v) => v.locationMatch === 'VENUE' || !v.goongId)).toBe(true);
    // Other test records can push Hanoi restaurants onto a second page.
    await fixture.pool.query('truncate discovery_records cascade');
    await importRecords(fixture.pool, places);
    await importRecords(fixture.pool, places);
    const service = new CatalogDiscoveryService(new Database(fixture.pool));
    const expected = venues.filter((v) => v.locationMatch !== 'UNRESOLVED');
    expect(expected).toHaveLength(17);
    const list = await service.list({ region: 'Hà Nội', pageSize: '20' });
    expect(list.items.filter((item) => venues.some((v) => v.id === item.id))).toHaveLength(17);
    for (const v of expected) {
      expect(list.items).toContainEqual(
        expect.objectContaining({ id: v.id, photoUrls: v.photoUrls }),
      );
    }
    for (const i of [12, 14, 15])
      await expect(service.detail(venues[i].id)).rejects.toThrow('Place not found');
  });

  it('US009-AC18 binds curated photos to the eligible UUID and provider identity', async () => {
    const [venue] = requireCjs('../scripts/hanoi-restaurants.json');
    const service = new CatalogDiscoveryService(new Database(fixture.pool));
    await importRecords(fixture.pool, [venue]);
    expect((await service.detail(venue.id)).photoUrls).toEqual(venue.photoUrls);
    expect((await service.list({ q: venue.name })).items).toContainEqual(
      expect.objectContaining({ id: venue.id, photoUrls: venue.photoUrls }),
    );
    await fixture.pool.query(
      "update discovery_records set provider_id='curated:other' where id=$1",
      [venue.id],
    );
    expect((await service.detail(venue.id)).photoUrls).toBeUndefined();
    await fixture.pool.query('update discovery_records set eligible=false where id=$1', [venue.id]);
    await expect(service.detail(venue.id)).rejects.toThrow('Place not found');
  });

  it('seeds and replays catalog-places.json idempotently with UUID primary keys', async () => {
    await fixture.pool.query('truncate discovery_records cascade');
    await importRecords(fixture.pool, catalogPlaces);
    await importRecords(fixture.pool, catalogPlaces);
    const list = await (await get('/records?pageSize=20')).json();
    expect(list.total).toBe(6);
    expect(list.items.every((item: { id: string }) => isUuid(item.id))).toBe(true);
    expect(await (await get('/regions')).json()).toEqual({ items: ['Hội An', 'Đà Nẵng'] });

    const filtered = await (
      await get(
        `/records?region=${encodeURIComponent('Đà Nẵng')}&kind=DESTINATION&priceLimit=60000`,
      )
    ).json();
    expect(filtered.total).toBe(2);
    expect(filtered.items.map((item: { name: string }) => item.name)).toEqual([
      'Bảo tàng Mỹ thuật Đà Nẵng',
      'Bảo tàng Điêu khắc Chăm Đà Nẵng',
    ]);
    const fineArts = await (await get('/c33a0000-0000-4000-8000-000000000002')).json();
    expect(fineArts.updatedAt).toBe('2026-01-21T17:00:00.000Z');
    expect(fineArts.evidence[0].sourceId).toBe('curated:da-nang-fine-arts-museum');
    expect(deterministicUuid('check')).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('upgrades cleanly from the three main migrations to 0003_discovery_catalog while preserving existing users', async () => {
    const db = await isolatedDatabase();
    try {
      const journal = JSON.parse(
        await readFile(resolve(ROOT, 'apps/api/drizzle/meta/_journal.json'), 'utf8'),
      );
      await db.pool.query(
        'create schema drizzle; create table drizzle.__drizzle_migrations(id serial primary key,hash text not null,created_at bigint)',
      );
      for (const entry of journal.entries.slice(0, 3)) {
        const sql = await readFile(resolve(ROOT, `apps/api/drizzle/${entry.tag}.sql`), 'utf8');
        await db.pool.query(sql.replaceAll('--> statement-breakpoint', ''));
        await db.pool.query(
          'insert into drizzle.__drizzle_migrations(hash,created_at) values($1,$2)',
          [createHash('sha256').update(sql).digest('hex'), entry.when],
        );
      }
      const userId = (
        await db.pool.query(
          `insert into users(email,display_name,password_hash,email_verified_at,auth_method)
           values('upgrade-kept@example.com','Kept User','hash',now(),'password') returning id`,
        )
      ).rows[0].id;
      await migrate(db.pool);
      await migrate(db.pool);
      expect((await db.pool.query('select id,email from users')).rows).toEqual([
        { id: userId, email: 'upgrade-kept@example.com' },
      ]);
      expect(
        (await db.pool.query('select count(*)::int as n from drizzle.__drizzle_migrations')).rows[0]
          .n,
      ).toBe(journal.entries.length);
      const idType = (
        await db.pool.query(
          "select data_type from information_schema.columns where table_schema='public' and table_name='discovery_records' and column_name='id'",
        )
      ).rows[0].data_type;
      expect(idType).toBe('uuid');
    } finally {
      await db.close();
    }
  });
});
