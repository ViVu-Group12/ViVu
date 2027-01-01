import 'reflect-metadata';
import { CatalogDiscoveryService } from '../src/discovery/catalog-discovery.service.js';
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
      {
        provide: CatalogDiscoveryService,
        useValue: {
          resolveGoong: async (ids: string[]) =>
            new Map([
              [ids[0], { id: 'catalog-id' }],
              [ids[1], null],
            ]),
        },
      },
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

it('US009 resolves Explore suggestions and withholds identity conflicts', async () => {
  process.env.GOONG_API_KEY = 'http-test-secret';
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'OK',
          predictions: ['matched', 'conflict', 'other'].map((place_id) => ({
            place_id,
            description: 'Same name',
          })),
        }),
      ),
    );
  const response = await localFetch(
    origin + '/api/v1/maps/places?q=cafe&lat=21&lng=105&explore=true',
    { headers: sessionHeaders },
  );
  const { items } = await response.json();
  expect(items).toMatchObject([{ id: 'matched', catalog: { id: 'catalog-id' } }, { id: 'other' }]);
  expect(items[1]).not.toHaveProperty('catalog');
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
it('offers authenticated read-only Goong search through the real HTTP route', async () => {
  process.env.GOONG_API_KEY = 'http-test-secret';
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify({ status: 'ZERO_RESULTS' })));
  const response = await localFetch(
    `${origin}/api/v1/maps/places?category=restaurants&lat=21&lng=105`,
    { headers: sessionHeaders },
  );
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(await response.json()).toEqual({ items: [], source: 'Goong' });
});
it('handles encoded Goong identifiers containing slashes through the real detail route', async () => {
  process.env.GOONG_API_KEY = 'http-test-secret';
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(
      JSON.stringify({
        status: 'OK',
        result: {
          place_id: 'id/with+symbols=',
          name: 'Cafe',
          formatted_address: 'Hanoi',
          types: ['cafe'],
          geometry: { location: { lat: 21, lng: 105 } },
        },
      }),
    ),
  );
  const response = await localFetch(
    `${origin}/api/v1/maps/places/${encodeURIComponent('id/with+symbols=')}`,
    { headers: sessionHeaders },
  );
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ id: 'id/with+symbols=', lat: 21, lng: 105 });
});
it('rejects unknown and repeated query parameters at the HTTP boundary', async () => {
  const upstream = jest.spyOn(globalThis, 'fetch');
  const response = await localFetch(`${origin}/api/v1/maps/places?q=cafe&q=hotel&lat=21&lng=105`, {
    headers: sessionHeaders,
  });
  expect(response.status).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
});
it('returns configuration errors without leaking the key or provider URL', async () => {
  delete process.env.GOONG_API_KEY;
  const response = await localFetch(`${origin}/api/v1/maps/places?q=cafe&lat=21&lng=105`, {
    headers: sessionHeaders,
  });
  expect(response.status).toBe(503);
  const body = await response.json();
  expect(body).toMatchObject({ code: 'GOONG_NOT_CONFIGURED' });
  expect(JSON.stringify(body)).not.toMatch(/GOONG_API_KEY|\.env|rsapi\.goong\.io/);
});
