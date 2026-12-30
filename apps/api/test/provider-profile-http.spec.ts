import 'reflect-metadata';
import { afterAll, beforeAll, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { configureApp } from '../src/app.js';
import { Database } from '../src/database.js';
import { migrate } from '../src/migrations.js';
import { SessionGuard } from '../src/auth.js';
import { SessionService, unauthorized } from '../src/accounts/sessions.js';
import { ProviderProfileController } from '../src/providers/provider-profile.controller.js';
import { ProviderProfileService } from '../src/providers/provider-profile.service.js';
import { databaseDescribe, isolatedDatabase } from './db-helper.js';

databaseDescribe('Provider onboarding HTTP and persistence', () => {
  let db: Awaited<ReturnType<typeof isolatedDatabase>>;
  let app: INestApplication;
  let base: string;
  let ownerId: string;
  let otherId: string;
  const ownerToken = 'a'.repeat(43);
  const otherToken = 'b'.repeat(43);
  const authSecret = process.env.AUTH_SECRET;
  const draft = {
    businessName: 'Lotus Tours',
    address: '12 Hue Street',
    contactEmail: 'contact@example.com',
    photoUrls: ['https://example.com/business.jpg'],
  };

  beforeAll(async () => {
    process.env.AUTH_SECRET = 'profile-http-test-secret-longer-than-32-characters';
    db = await isolatedDatabase();
    await migrate(db.pool);
    const result = await db.pool.query<{ id: string }>(
      "insert into users (email) values ('owner@example.com'), ('other@example.com') returning id",
    );
    [ownerId, otherId] = result.rows.map((row) => row.id);
    const database = new Database(db.pool);
    const module = await Test.createTestingModule({
      controllers: [ProviderProfileController],
      providers: [
        ProviderProfileService,
        SessionGuard,
        {
          provide: Database,
          useValue: { pool: db.pool, transaction: database.transaction.bind(database) },
        },
        {
          provide: SessionService,
          useValue: {
            current: async (token?: string) => {
              if (token === ownerToken) return { id: ownerId, role: 'TRAVELER' };
              if (token === otherToken) return { id: otherId, role: 'TRAVELER' };
              throw unauthorized();
            },
          },
        },
      ],
    }).compile();
    app = module.createNestApplication({ logger: false, bodyParser: false });
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    base = `${await app.getUrl()}/api/providers/profile`;
  });

  afterAll(async () => {
    await app?.close();
    await db?.close();
    if (authSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = authSecret;
  });

  function request(method: string, token?: string, body?: object, suffix = '') {
    return fetch(base + suffix, {
      method,
      headers: {
        ...(token ? { Cookie: `vivu.sid=${token}` } : {}),
        Origin: process.env.APP_ORIGIN ?? 'http://127.0.0.1:5173',
        'X-Vivu-Request': '1',
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  it('scopes drafts to the session, rejects forged state, and submits exactly one pending version', async () => {
    expect((await request('GET')).status).toBe(401);
    expect(
      (await request('POST', ownerToken, { ...draft, address: 'Hue\u0000Street' })).status,
    ).toBe(400);
    expect(
      (await request('POST', ownerToken, { ...draft, ownerUserId: otherId, status: 'APPROVED' }))
        .status,
    ).toBe(400);
    expect(
      (await request('POST', ownerToken, { ...draft, photoUrls: ['http://example.com/photo.jpg'] }))
        .status,
    ).toBe(400);
    const attempts = await Promise.all([
      request('POST', ownerToken, draft),
      request('POST', ownerToken, draft),
    ]);
    expect(attempts.map((response) => response.status).sort()).toEqual([201, 409]);
    const saved = await attempts.find((response) => response.status === 201)!.json();
    expect(saved).toMatchObject({
      ownerUserId: ownerId,
      status: 'DRAFT',
      version: 1,
      photoUrls: draft.photoUrls,
    });
    expect((await request('GET', otherToken)).status).toBe(404);
    expect((await request('PATCH', otherToken, { ...draft, expectedVersion: 1 })).status).toBe(404);
    expect((await request('PATCH', ownerToken, { ...draft, expectedVersion: 99 })).status).toBe(
      409,
    );
    const submissions = await Promise.all([
      request('POST', ownerToken, { expectedVersion: 1 }, '/submission'),
      request('POST', ownerToken, { expectedVersion: 1 }, '/submission'),
    ]);
    for (const response of submissions) {
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ id: saved.id, status: 'PENDING', version: 2 });
    }
    expect(
      (await db.pool.query('select role from users where id = $1', [ownerId])).rows[0].role,
    ).toBe('TRAVELER');

    await db.pool.query(
      "update provider_profiles set status = 'REJECTED', last_decision_reason = 'Check address', version = 3 where id = $1",
      [saved.id],
    );
    expect(await (await request('GET', ownerToken)).json()).toMatchObject({
      status: 'REJECTED',
      lastDecisionReason: 'Check address',
      version: 3,
    });
    const edited = await request('PATCH', ownerToken, {
      ...draft,
      address: '14 Hue Street',
      expectedVersion: 3,
    });
    expect(await edited.json()).toMatchObject({
      status: 'DRAFT',
      lastDecisionReason: null,
      version: 4,
    });
    const resubmitted = await request('POST', ownerToken, { expectedVersion: 4 }, '/submission');
    expect(await resubmitted.json()).toMatchObject({ status: 'PENDING', version: 5 });
  });
});
