import 'reflect-metadata';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, jest } from '@jest/globals';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { MapsController } from '../src/maps/maps.controller.js';
import { MapsService } from '../src/maps/maps.service.js';
import { configureApp } from '../src/app.js';
import { SessionGuard } from '../src/auth.js';
import { SessionService, unauthorized } from '../src/accounts/sessions.js';
import { MapsRequestGuard } from '../src/maps/maps-request.guard.js';
import { RateLimiter } from '../src/accounts/rate-limit.js';
import { AccountError } from '../src/accounts/errors.js';

const localFetch = globalThis.fetch;
const sessionToken = 's'.repeat(43);
const sessionHeaders = { Cookie: `vivu.sid=${sessionToken}` };
const quotaCalls: { group: string; client: string }[] = [];
let blockedBucket: string | undefined;
let app: INestApplication, origin: string;
const originalKey = process.env.GOONG_API_KEY;
const originalSecret = process.env.AUTH_SECRET;
beforeAll(async () => {
  process.env.AUTH_SECRET = 'map-http-test-secret-longer-than-32-characters';
  const module = await Test.createTestingModule({
    controllers: [MapsController],
    providers: [
      MapsService,
      SessionGuard,
      MapsRequestGuard,
      {
        provide: RateLimiter,
        useValue: {
          async check(group: string, client: string) {
            quotaCalls.push({ group, client });
            if (group === blockedBucket)
              throw new AccountError(429, 'RATE_LIMITED', 'Too many requests.', undefined, 30);
          },
        },
      },
      {
        provide: SessionService,
        useValue: {
          current: async (token?: string) => {
            if (token !== sessionToken) throw unauthorized();
            return { id: 'map-user', role: 'TRAVELER' };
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
afterEach(() => {
  jest.restoreAllMocks();
  if (originalKey === undefined) delete process.env.GOONG_API_KEY;
  else process.env.GOONG_API_KEY = originalKey;
});
afterAll(async () => {
  await app?.close();
  if (originalSecret === undefined) delete process.env.AUTH_SECRET;
  else process.env.AUTH_SECRET = originalSecret;
});
beforeEach(() => {
  quotaCalls.length = 0;
  blockedBucket = undefined;
});

it('requires a session before making any paid Goong request', async () => {
  const upstream = jest.spyOn(globalThis, 'fetch');
  for (const path of ['/api/v1/maps/places?q=cafe&lat=21&lng=105', '/api/v1/maps/places/id']) {
    for (const headers of [{}, { Cookie: 'vivu.sid=expired' }]) {
      const response = await localFetch(`${origin}${path}`, { headers });
      expect(response.status).toBe(401);
    }
  }
  expect(upstream).not.toHaveBeenCalled();
  expect(quotaCalls).toEqual([]);
});
it.each(['mapSearch', 'mapSearchIp', 'mapDetail', 'mapDetailIp'])(
  'rejects an exhausted %s budget before calling Goong',
  async (group) => {
    blockedBucket = group;
    const upstream = jest.spyOn(globalThis, 'fetch');
    const path = group.startsWith('mapDetail')
      ? '/api/v1/maps/places/place-id'
      : '/api/v1/maps/places?q=cafe&lat=21&lng=105';
    const response = await localFetch(`${origin}${path}`, {
      headers: { ...sessionHeaders, 'X-Forwarded-For': '203.0.113.123' },
    });
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('30');
    expect(upstream).not.toHaveBeenCalled();
    expect(quotaCalls.some((entry) => entry.client.includes('203.0.113.123'))).toBe(false);
  },
);
it('offers authenticated read-only curated search through the real HTTP route without calling Goong', async () => {
  delete process.env.GOONG_API_KEY;
  const upstream = jest.spyOn(globalThis, 'fetch');
  const response = await localFetch(
    `${origin}/api/v1/maps/places?category=restaurants&lat=21.03&lng=105.85`,
    { headers: sessionHeaders },
  );
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  const body = (await response.json()) as { items: unknown[]; source: string };
  expect(body.source).toBe('ViVu');
  expect(body.items.length).toBeGreaterThan(0);
  expect(upstream).not.toHaveBeenCalled();
});
it('resolves curated detail identifiers through the real detail route and rejects unknown IDs with 404', async () => {
  delete process.env.GOONG_API_KEY;
  const upstream = jest.spyOn(globalThis, 'fetch');
  const response = await localFetch(
    `${origin}/api/v1/maps/places/${encodeURIComponent('curated:cham-museum')}`,
    { headers: sessionHeaders },
  );
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    id: 'curated:cham-museum',
    name: 'Bảo tàng Điêu khắc Chăm Đà Nẵng',
    lat: 16.060681,
    lng: 108.2235363,
    source: 'ViVu',
  });
  const missing = await localFetch(
    `${origin}/api/v1/maps/places/${encodeURIComponent('id/with+symbols=')}`,
    { headers: sessionHeaders },
  );
  expect(missing.status).toBe(404);
  expect(upstream).not.toHaveBeenCalled();
});
it('rejects unknown and repeated query parameters at the HTTP boundary', async () => {
  const upstream = jest.spyOn(globalThis, 'fetch');
  const response = await localFetch(`${origin}/api/v1/maps/places?q=cafe&q=hotel&lat=21&lng=105`, {
    headers: sessionHeaders,
  });
  expect(response.status).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
});
it('returns curated empty results offline without leaking provider config', async () => {
  delete process.env.GOONG_API_KEY;
  const response = await localFetch(
    `${origin}/api/v1/maps/places?q=nonexistent-place-xyz&lat=21&lng=105`,
    { headers: sessionHeaders },
  );
  expect(response.status).toBe(200);
  const body = await response.json();
  expect(body).toEqual({ items: [], source: 'ViVu' });
  expect(JSON.stringify(body)).not.toMatch(/GOONG_API_KEY|\.env|rsapi\.goong\.io/);
});
