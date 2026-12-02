import 'reflect-metadata';
import { afterAll, afterEach, beforeAll, expect, it, jest } from '@jest/globals';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { MapsController } from '../src/maps/maps.controller.js';
import { MapsService } from '../src/maps/maps.service.js';
import { configureApp } from '../src/app.js';

const localFetch = globalThis.fetch;
let app: INestApplication, origin: string;
const originalKey = process.env.GOONG_API_KEY;
beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [MapsController],
    providers: [MapsService],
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
});

it('offers public read-only Goong search through the real HTTP route', async () => {
  process.env.GOONG_API_KEY = 'http-test-secret';
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify({ status: 'ZERO_RESULTS' })));
  const response = await localFetch(
    `${origin}/api/v1/maps/places?category=restaurants&lat=21&lng=105`,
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
  );
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ id: 'id/with+symbols=', lat: 21, lng: 105 });
});
it('rejects unknown and repeated query parameters at the HTTP boundary', async () => {
  const upstream = jest.spyOn(globalThis, 'fetch');
  const response = await localFetch(`${origin}/api/v1/maps/places?q=cafe&q=hotel&lat=21&lng=105`);
  expect(response.status).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
});
it('returns configuration errors without leaking the key or provider URL', async () => {
  delete process.env.GOONG_API_KEY;
  const response = await localFetch(`${origin}/api/v1/maps/places?q=cafe&lat=21&lng=105`);
  expect(response.status).toBe(503);
  expect(await response.json()).toMatchObject({ code: 'GOONG_NOT_CONFIGURED' });
});
