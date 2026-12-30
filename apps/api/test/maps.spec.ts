import 'reflect-metadata';
import collector from '../scripts/collect-pois.cjs';
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AccountError } from '../src/accounts/errors.js';
import { RateLimiter } from '../src/accounts/rate-limit.js';
import { SessionService } from '../src/accounts/sessions.js';
import { ActivitiesController } from '../src/activities/activities.controller.js';
import { ActivitiesService } from '../src/activities/activities.service.js';
import { OrderingRequestGuard } from '../src/activities/ordering-request.guard.js';
import { configureApp } from '../src/app.js';
import { SessionGuard } from '../src/auth.js';
import { MapsRequestGuard } from '../src/maps/maps-request.guard.js';
import { MapsService } from '../src/maps/maps.service.js';

const detail = {
  status: 'OK',
  result: {
    place_id: 'goong/place+1=',
    name: '<b>Cafe</b>',
    formatted_address: 'Hang Bac, Hanoi',
    geometry: { location: { lat: 21.03, lng: 105.85 } },
    types: ['cafe'],
  },
};
const predictions = {
  status: 'OK',
  predictions: [
    {
      place_id: 'goong/place+1=',
      description: 'Cafe, Hanoi',
      structured_formatting: { main_text: 'Cafe', secondary_text: 'Hanoi' },
      types: ['cafe'],
    },
  ],
};
let service: MapsService;
const originalKey = process.env.GOONG_API_KEY;
beforeEach(() => {
  process.env.GOONG_API_KEY = 'server-secret';
  service = new MapsService();
});
afterEach(() => {
  if (originalKey === undefined) delete process.env.GOONG_API_KEY;
  else process.env.GOONG_API_KEY = originalKey;
  jest.restoreAllMocks();
});
describe('Goong map boundary supporting Provider live lookup', () => {
  it('lets live text search find places across Vietnam beyond the nearby category radius', async () => {
    const upstream = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(predictions)));
    await service.search({ q: 'Da Nang', lat: '21.03', lng: '105.85', category: 'all' }, true);
    const url = new URL(String(upstream.mock.calls[0][0]));
    expect(url.searchParams.get('radius')).toBe('2000');
    expect(url.searchParams.get('input')).toBe('Da Nang');
  });
  it('normalizes autocomplete and sends category keywords and coordinates to the fixed Goong host', async () => {
    const upstream = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(predictions)));
    expect(
      await service.search({ q: 'lake', lat: '21.03', lng: '105.85', category: 'cafes' }, true),
    ).toEqual({
      items: [{ id: 'goong/place+1=', name: 'Cafe', address: 'Hanoi', category: 'cafe' }],
      source: 'Goong',
    });
    const url = new URL(String(upstream.mock.calls[0][0]));
    expect(url.origin + url.pathname).toBe('https://rsapi.goong.io/v2/place/autocomplete');
    expect(url.searchParams.get('input')).toBe('cà phê lake');
    expect(url.searchParams.get('location')).toBe('21.03,105.85');
    expect(url.searchParams.get('radius')).toBe('10');
    expect(url.searchParams.get('api_key')).toBe('server-secret');
    expect(url.searchParams.get('limit')).toBe('5');
  });
  it('queries Goong for local specialties when Local food is selected', async () => {
    const upstream = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(predictions)));
    await service.search({ lat: '21.03', lng: '105.85', category: 'local-food' }, true);
    const url = new URL(String(upstream.mock.calls[0][0]));
    expect(url.searchParams.get('input')).toBe('đặc sản');
    expect(url.searchParams.get('radius')).toBe('10');
  });
  it('allows category-only live searches and returns an explicit empty result', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ status: 'ZERO_RESULTS' })));
    expect(await service.search({ lat: '21', lng: '105', category: 'hotels' }, true)).toEqual({
      items: [],
      source: 'Goong',
    });
  });
  it.each([
    { q: 'a', lat: '21', lng: '105' },
    { q: 'cafe', lat: '', lng: '105' },
    { q: 'cafe', lat: 'NaN', lng: '105' },
    { q: 'cafe', lat: '91', lng: '105' },
    { q: 'cafe', lat: '21', lng: '181' },
    { q: ['cafe'], lat: '21', lng: '105' },
    { q: 'cafe', lat: '21', lng: '105', category: 'invalid' },
    { q: 'cafe', lat: '21', lng: '105', api_key: 'override' },
  ])('rejects invalid search input before making paid requests: %j', async (input) => {
    const upstream = jest.spyOn(globalThis, 'fetch');
    await expect(service.search(input)).rejects.toMatchObject({ status: 400 });
    expect(upstream).not.toHaveBeenCalled();
  });
  it('returns only validated live details without trusting upstream links or HTML', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(detail)));
    expect(await service.detail('goong/place+1=', true)).toEqual({
      id: 'goong/place+1=',
      name: '<b>Cafe</b>',
      address: 'Hang Bac, Hanoi',
      category: 'cafe',
      lat: 21.03,
      lng: 105.85,
      source: 'Goong',
    });
  });
  it.each([NaN, 100, '21.03'])('rejects malformed live detail coordinates %s', async (lat) => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          ...detail,
          result: { ...detail.result, geometry: { location: { lat, lng: 105.85 } } },
        }),
      ),
    );
    await expect(service.detail('goong/place+1=', true)).rejects.toMatchObject({ status: 502 });
  });
  it('rejects a mismatched live detail identity', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(detail)));
    await expect(service.detail('different-id', true)).rejects.toMatchObject({ status: 502 });
  });
  it('reports missing configuration without making a live request', async () => {
    delete process.env.GOONG_API_KEY;
    const upstream = jest.spyOn(globalThis, 'fetch');
    await expect(service.detail('place-id', true)).rejects.toMatchObject({ status: 503 });
    expect(upstream).not.toHaveBeenCalled();
  });
  it.each([429, 403, 500])('sanitizes HTTP %s upstream errors', async (status) => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('server-secret', { status }));
    try {
      await service.detail('place-id', true);
      throw new Error('Expected failure');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect(JSON.stringify((error as HttpException).getResponse())).not.toContain('server-secret');
      expect((error as HttpException).getStatus()).toBe(status === 429 ? 429 : 502);
    }
  });
  it.each([
    { status: 'REQUEST_DENIED', error_message: 'server-secret' },
    { status: 'OK', predictions: 'invalid' },
  ])('rejects malformed and denied live autocomplete responses', async (payload) => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(payload)));
    await expect(service.search({ q: 'cafe', lat: '21', lng: '105' }, true)).rejects.toMatchObject({
      status: 502,
    });
  });
  it('sanitizes network errors including provider URLs', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('https://rsapi.goong.io/?api_key=server-secret'));
    await expect(service.detail('place-id', true)).rejects.toMatchObject({ status: 502 });
  });
});

describe('US028 Goong Directions V2', () => {
  const a = { lat: 21, lng: 105 },
    b = { lat: 21.01, lng: 105.01 };
  const result = (points: unknown, value: unknown = 1234) => ({
    routes: [{ legs: [{ distance: { value } }], overview_polyline: { points } }],
  });
  it.each(['car', 'bike'] as const)(
    'decodes a status-free %s route in GeoJSON order',
    async (vehicle) => {
      const upstream = jest
        .spyOn(globalThis, 'fetch')
        .mockResolvedValue(Response.json(result('_p~iF~ps|U_ulLnnqC')));
      await expect(service.directions(a, b, vehicle)).resolves.toEqual({
        distanceMeters: 1234,
        coordinates: [
          [-120.2, 38.5],
          [-120.95, 40.7],
        ],
      });
      const url = new URL(String(upstream.mock.calls[0][0]));
      expect(url.origin + url.pathname).toBe('https://rsapi.goong.io/v2/direction');
      expect(Object.fromEntries(url.searchParams)).toEqual({
        origin: '21,105',
        destination: '21.01,105.01',
        vehicle,
        api_key: 'server-secret',
      });
    },
  );
  it.each([
    {},
    { routes: [] },
    result('???'),
    result('~~~~~~~'),
    result('!!!!'),
    result('????', -1),
    result('????', '100'),
    { status: 'ZERO_RESULTS' },
  ])('rejects broken directions %j', async (response) => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(response));
    await expect(service.directions(a, b, 'car')).rejects.toMatchObject({ status: 502 });
  });
  it('avoids paid calls for repeated stops and missing credentials', async () => {
    const upstream = jest.spyOn(globalThis, 'fetch');
    delete process.env.GOONG_API_KEY;
    await expect(service.directions(a, a, 'car')).resolves.toEqual({
      distanceMeters: 0,
      coordinates: [],
    });
    await expect(service.directions(a, b, 'car')).rejects.toMatchObject({ status: 503 });
    expect(upstream).not.toHaveBeenCalled();
  });
  it('handles quota and transport failure', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockRejectedValueOnce(new Error('timeout'));
    await expect(service.directions(a, b, 'bike')).rejects.toMatchObject({ status: 429 });
    await expect(service.directions(a, b, 'bike')).rejects.toMatchObject({ status: 502 });
  });
  it('enforces session 401 and mapRoute 429 with Retry-After before touching itinerary or Goong', async () => {
    const originalSecret = process.env.AUTH_SECRET;
    process.env.AUTH_SECRET = originalSecret || 'test-auth-secret-at-least-32-characters-long';
    const userId = randomUUID();
    const current = jest.fn<() => Promise<{ id: string; role: 'TRAVELER' }>>();
    const check = jest.fn<(group: string, client: string) => Promise<void>>();
    const routeEndpoints = jest.fn(async () => ({ origin: a, destination: b }));
    const directions = jest.fn(async () => ({
      distanceMeters: 700,
      coordinates: [
        [105, 21],
        [105.01, 21.01],
      ],
    }));
    const module = await Test.createTestingModule({
      controllers: [ActivitiesController],
      providers: [
        SessionGuard,
        MapsRequestGuard,
        OrderingRequestGuard,
        { provide: SessionService, useValue: { current } },
        { provide: RateLimiter, useValue: { check } },
        { provide: ActivitiesService, useValue: { routeEndpoints } },
        { provide: MapsService, useValue: { directions } },
      ],
    }).compile();
    const app = module.createNestApplication();
    try {
      configureApp(app);
      await app.listen(0, '127.0.0.1');
      const url = `${await app.getUrl()}/api/trips/${randomUUID()}/days/${randomUUID()}/routes/${randomUUID()}?vehicle=car&expectedVersion=1`;
      current.mockRejectedValueOnce(new AccountError(401, 'UNAUTHENTICATED', 'Sign in required.'));
      const unauth = await fetch(url);
      expect(unauth.status).toBe(401);
      expect(check).not.toHaveBeenCalled();
      expect(routeEndpoints).not.toHaveBeenCalled();
      expect(directions).not.toHaveBeenCalled();

      current.mockResolvedValue({ id: userId, role: 'TRAVELER' });
      check.mockRejectedValueOnce(
        new AccountError(429, 'RATE_LIMITED', 'Too many requests.', undefined, 42),
      );
      const limited = await fetch(url);
      expect(limited.status).toBe(429);
      expect(limited.headers.get('retry-after')).toBe('42');
      expect(check).toHaveBeenCalledWith('mapRoute', `account:${userId}`);
      expect(routeEndpoints).not.toHaveBeenCalled();
      expect(directions).not.toHaveBeenCalled();

      check.mockResolvedValue(undefined);
      const ok = await fetch(url);
      expect(ok.status).toBe(200);
      expect(ok.headers.get('cache-control')).toBe('private, no-store');
      expect(check).toHaveBeenCalledWith('mapRouteIp', expect.stringMatching(/^ip:/));
      expect(directions).toHaveBeenCalledTimes(1);
    } finally {
      await app.close();
      if (originalSecret === undefined) delete process.env.AUTH_SECRET;
      else process.env.AUTH_SECRET = originalSecret;
    }
  });
});

describe('Curated map results', () => {
  it('returns only trusted curated/collected places without calling Goong autocomplete or detail', async () => {
    const maps = new MapsService();
    const query = { q: 'fresh garden', lat: '21.03', lng: '105.85' };
    delete process.env.GOONG_API_KEY;
    const offline = await maps.search(query);
    expect(offline.source).toBe('ViVu');
    expect(offline.items).toHaveLength(1);
    const trusted = offline.items[0];
    expect(trusted.name).toBe('Fresh Garden - 44 Nguyễn Khánh Toàn');
    process.env.GOONG_API_KEY = 'test';
    const upstream = jest.spyOn(globalThis, 'fetch');
    const response = await maps.search(query);
    expect(response).toEqual({ items: [trusted], source: 'ViVu' });
    const detail = await maps.detail(trusted.id);
    expect(detail).toMatchObject({
      name: trusted.name,
      source: 'ViVu',
      address: trusted.address,
      lat: expect.any(Number),
      lng: expect.any(Number),
      menu: expect.any(Array),
    });
    await expect(maps.detail('unknown-goong-only-id')).rejects.toMatchObject({ status: 404 });
    expect(upstream).not.toHaveBeenCalled();
  });
  it('resolves verified aliases and seeded catalog places with coordinates for routing', async () => {
    const place = collector.published().find((p) => p.name === 'Meat Plus Hồ Tây')!;
    expect(place.aliases).toHaveLength(2);
    const upstream = jest.spyOn(globalThis, 'fetch');
    const maps = new MapsService();
    const { items, source } = await maps.search({ q: place.name, lat: '21.04', lng: '105.81' });
    expect(source).toBe('ViVu');
    expect(items.map((p) => p.id)).toEqual([place.id]);
    expect(await maps.detail(place.aliases[0])).toMatchObject({
      source: 'ViVu',
      address: place.address,
      lat: place.lat,
      lng: place.lng,
    });
    const danang = await maps.search({ q: 'Bảo tàng Điêu khắc Chăm', lat: '16.06', lng: '108.22' });
    expect(danang.source).toBe('ViVu');
    expect(danang.items[0]).toMatchObject({
      id: 'curated:cham-museum',
      name: 'Bảo tàng Điêu khắc Chăm Đà Nẵng',
      category: 'attractions',
    });
    expect(await maps.detail('curated:cham-museum')).toMatchObject({
      source: 'ViVu',
      lat: 16.060681,
      lng: 108.2235363,
    });
    expect(upstream).not.toHaveBeenCalled();
  });
  it('withholds review entries, honors category and distance, and excludes unlicensed images', async () => {
    const maps = new MapsService();
    const upstream = jest.spyOn(globalThis, 'fetch');
    const center = { lat: '21.03', lng: '105.85' };
    expect(await maps.search({ ...center, q: 'DanBam' })).toEqual({ items: [], source: 'ViVu' });
    expect(await maps.search({ ...center, category: 'hotels' })).toEqual({
      items: [],
      source: 'ViVu',
    });
    expect(await maps.search({ ...center, category: 'restaurants', lat: '16' })).toEqual({
      items: [],
      source: 'ViVu',
    });
    expect((await maps.search({ ...center, category: 'restaurants' })).items).toHaveLength(5);
    const places = await maps.search({ ...center, q: 'meat plus ho tay' });
    const detail = await maps.detail(places.items[0].id);
    expect(detail).not.toHaveProperty('photo');
    expect(detail).toMatchObject({
      source: 'ViVu',
      menu: expect.arrayContaining([expect.objectContaining({ price: '~405.000đ' })]),
    });
    expect(upstream).not.toHaveBeenCalled();
  });
});
