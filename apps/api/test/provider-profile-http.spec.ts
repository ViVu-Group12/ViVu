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
import { CatalogDiscoveryService } from '../src/discovery/catalog-discovery.service.js';
import { databaseDescribe, isolatedDatabase } from './db-helper.js';

databaseDescribe('Provider onboarding HTTP and persistence', () => {
  let db: Awaited<ReturnType<typeof isolatedDatabase>>;
  let app: INestApplication;
  let base: string;
  let catalogDiscovery: CatalogDiscoveryService;
  let ownerId: string;
  let otherId: string;
  let noPhotoOwnerId: string;
  const ownerToken = 'a'.repeat(43);
  const otherToken = 'b'.repeat(43);
  const noPhotoToken = 'c'.repeat(43);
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
      "insert into users (email) values ('owner@example.com'), ('other@example.com'), ('nophoto@example.com') returning id",
    );
    [ownerId, otherId, noPhotoOwnerId] = result.rows.map((row) => row.id);
    const database = new Database(db.pool);
    const module = await Test.createTestingModule({
      controllers: [ProviderProfileController],
      providers: [
        ProviderProfileService,
        CatalogDiscoveryService,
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
              if (token === noPhotoToken) return { id: noPhotoOwnerId, role: 'TRAVELER' };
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
    catalogDiscovery = app.get(CatalogDiscoveryService);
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

  it('covers photo-free drafts, CSRF denial, rejected direct resubmit block, and approved-profile edit withholding discovery (US022-AC01..AC06)', async () => {
    // Missing CSRF header must be rejected before handler execution.
    const csrfBlocked = await fetch(base, {
      method: 'POST',
      headers: {
        Cookie: `vivu.sid=${noPhotoToken}`,
        Origin: 'https://evil.example',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        businessName: 'No Photo Hostel',
        address: '88 Tran Phu, Nha Trang',
        contactEmail: 'hostel@example.com',
      }),
    });
    expect(csrfBlocked.status).toBe(403);

    // US022-AC01: Draft without photos succeeds and keeps user role as TRAVELER.
    const createdRes = await request('POST', noPhotoToken, {
      businessName: 'No Photo Hostel',
      address: '88 Tran Phu, Nha Trang',
      contactEmail: 'hostel@example.com',
    });
    expect(createdRes.status).toBe(201);
    const profile = (await createdRes.json()) as {
      id: string;
      status: string;
      version: number;
      photoUrls: string[];
    };
    expect(profile).toMatchObject({
      status: 'DRAFT',
      version: 1,
      photoUrls: [],
    });
    expect(
      (await db.pool.query('select role from users where id = $1', [noPhotoOwnerId])).rows[0].role,
    ).toBe('TRAVELER');

    // US022-AC05: Foreign user cannot submit another owner's profile; stale version on submission fails with 409.
    expect((await request('POST', otherToken, { expectedVersion: 1 }, '/submission')).status).toBe(
      404,
    );
    expect(
      (await request('POST', noPhotoToken, { expectedVersion: 99 }, '/submission')).status,
    ).toBe(409);

    // US022-AC03: Rejected profile cannot be resubmitted without first correcting the draft.
    await db.pool.query(
      "update provider_profiles set status = 'REJECTED', last_decision_reason = 'Fix address', version = 2 where id = $1",
      [profile.id],
    );
    expect(
      (await request('POST', noPhotoToken, { expectedVersion: 2 }, '/submission')).status,
    ).toBe(409);

    // US022-AC04: Editing an APPROVED profile increments version, resets to DRAFT, and withholds its approved listing from discovery.
    await db.pool.query(
      "update provider_profiles set status = 'APPROVED', last_decision_reason = 'Verified', version = 3 where id = $1",
      [profile.id],
    );
    const {
      rows: [listing],
    } = await db.pool.query<{ id: string }>(
      `insert into service_listings (
        provider_profile_id, name, kind, region, address, description,
        website_url, phone, indicative_nightly_price_vnd, photo_urls,
        status, visibility, version, goong_match_choice
      ) values (
        $1, 'No Photo Hostel Nha Trang', 'HOTEL', 'Nha Trang', '88 Tran Phu, Nha Trang',
        'Clean central hostel.', 'https://hostel.example.com', '+842581234567', 350000, '{}',
        'APPROVED', 'VISIBLE', 2, 'NEW_PLACE'
      ) returning id`,
      [profile.id],
    );
    const {
      rows: [record],
    } = await db.pool.query<{ id: string }>(
      `insert into discovery_records (
        provider_id, name, kind, region, address, lat, lng, categories,
        indicative_price, website_url, phone, source_url, fetched_at, eligible, search_text
      ) values (
        $1, 'No Photo Hostel Nha Trang', 'HOTEL', 'Nha Trang',
        '88 Tran Phu, Nha Trang', 12.2388, 109.1967, ARRAY['HOTEL'], 350000,
        'https://hostel.example.com', '+842581234567', 'https://hostel.example.com',
        now(), true, 'no photo hostel nha trang'
      ) returning id`,
      [`provider:${listing.id}`],
    );
    await db.pool.query('update service_listings set discovery_record_id = $1 where id = $2', [
      record.id,
      listing.id,
    ]);

    // Visible while parent profile is APPROVED.
    const visibleBefore = await catalogDiscovery.detail(record.id);
    expect(visibleBefore.name).toBe('No Photo Hostel Nha Trang');

    // Owner edits approved profile -> returns to DRAFT (v4) and hides listing from public discovery.
    const editedApproved = await request('PATCH', noPhotoToken, {
      businessName: 'No Photo Hostel Updated',
      address: '90 Tran Phu, Nha Trang',
      contactEmail: 'hostel@example.com',
      expectedVersion: 3,
    });
    expect(editedApproved.status).toBe(200);
    expect(await editedApproved.json()).toMatchObject({
      status: 'DRAFT',
      version: 4,
      lastDecisionReason: null,
    });
    await expect(catalogDiscovery.detail(record.id)).rejects.toMatchObject({ status: 404 });
    const searchPool = await catalogDiscovery.list({ q: 'No Photo Hostel' });
    expect(searchPool.items).toHaveLength(0);
  });
});
