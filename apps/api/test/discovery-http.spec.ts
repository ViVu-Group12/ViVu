import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, expect, it, jest } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AccountError } from '../src/accounts/errors.js';
import { RateLimiter } from '../src/accounts/rate-limit.js';
import { SessionService, unauthorized } from '../src/accounts/sessions.js';
import { configureApp } from '../src/app.js';
import { SessionGuard } from '../src/auth.js';
import { settings } from '../src/config.js';
import { DiscoveryRequestGuard } from '../src/discovery/discovery-request.guard.js';
import { DiscoveryController } from '../src/discovery/discovery.controller.js';
import { DiscoveryService } from '../src/discovery/discovery.service.js';
import { DiscoveryProviders } from '../src/discovery/providers.js';

const validToken = 'd'.repeat(43);
const validCookie = `vivu.sid=${validToken}`;
const check = jest.fn<RateLimiter['check']>();
const interpret = jest.fn<DiscoveryProviders['interpret']>();
let app: INestApplication;
let url: string;
let restoreEnv: () => void;

beforeAll(async () => {
  const env = jest.replaceProperty(process, 'env', {
    ...process.env,
    AUTH_SECRET: 'discovery-test-secret-longer-than-32-characters',
    APP_ORIGIN: 'http://127.0.0.1:5173',
    MAIL_MODE: 'preview',
    VIVU_DISCOVERY_GOOGLE_PLACES_KEY: '',
  });
  restoreEnv = () => env.restore();
  const module = await Test.createTestingModule({
    controllers: [DiscoveryController],
    providers: [
      DiscoveryService,
      SessionGuard,
      DiscoveryRequestGuard,
      { provide: DiscoveryProviders, useValue: { interpret } },
      { provide: RateLimiter, useValue: { check } },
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
  url = (await app.getUrl()) + '/api/discovery/search';
});

afterAll(async () => {
  await app?.close();
  restoreEnv?.();
});

beforeEach(() => {
  check.mockReset().mockResolvedValue(undefined);
  interpret.mockReset().mockRejectedValue(new Error('unavailable'));
});

function search(body: unknown, includeRequestHeader = true, cookie: string | null = validCookie) {
  return fetch(url, {
    method: 'POST',
    headers: {
      Origin: settings().origin,
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
      ...(includeRequestHeader ? { 'X-Vivu-Request': '1' } : {}),
      'X-Forwarded-For': '203.0.113.55',
    },
    body: JSON.stringify(body),
  });
}

it('denies anonymous and invalid sessions with 401 before rate-limit or provider work on both natural and manual search', async () => {
  for (const body of [
    { mode: 'natural', query: 'Find a museum in Đà Nẵng' },
    { mode: 'manual', confirmedFilters: { region: 'Đà Nẵng', placeTypes: ['museum'] } },
  ]) {
    for (const cookie of [null, 'vivu.sid=short', `vivu.sid=${'x'.repeat(43)}`]) {
      const response = await search(body, true, cookie);
      expect(response.status).toBe(401);
    }
  }
  expect(check).not.toHaveBeenCalled();
  expect(interpret).not.toHaveBeenCalled();
});

it('rejects missing CSRF headers before the visitor quota and preserves manual discovery', async () => {
  const body = { mode: 'manual', confirmedFilters: { region: 'Đà Nẵng', placeTypes: ['museum'] } };
  expect((await search(body, false)).status).toBe(403);
  expect(check).not.toHaveBeenCalled();
  const response = await search(body);
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(await response.json()).toMatchObject({ items: [{ id: 'place-cham-museum' }] });
  expect(check).toHaveBeenCalledWith('discoverySearchIp', 'ip:127.0.0.1');
  expect(interpret).not.toHaveBeenCalled();
});

it('limits provider attempts and preserves usable filters on an HTTP outage', async () => {
  const body = {
    mode: 'natural',
    query: 'Find a museum',
    anchor: 'Đà Nẵng',
    confirmedFilters: { placeTypes: ['museum'] },
  };
  check.mockRejectedValueOnce(
    new AccountError(429, 'RATE_LIMITED', 'Please retry.', undefined, 30),
  );
  const limited = await search(body);
  expect(limited.status).toBe(429);
  expect(limited.headers.get('retry-after')).toBe('30');
  expect(interpret).not.toHaveBeenCalled();
  const unavailable = await search(body);
  expect(unavailable.status).toBe(503);
  expect(await unavailable.json()).toMatchObject({
    status: 'unavailable',
    interpretedFilters: { region: 'Đà Nẵng', placeTypes: ['museum'] },
  });
});
