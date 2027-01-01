import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { PoolClient } from 'pg';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.js';
import { Database } from '../src/database.js';
import { migrate } from '../src/migrations.js';
import type { Principal } from '../src/auth.js';
import { AdminApprovalService } from '../src/admin-approval/admin-approval.service.js';
import { ModerationPersistence } from '../src/moderation/moderation.persistence.js';
import { CatalogDiscoveryService } from '../src/discovery/catalog-discovery.service.js';
import { databaseDescribe, isolatedDatabase } from './db-helper.js';

const UUID_1 = '11111111-1111-4111-8111-111111111111';
const UUID_MISSING = '99999999-9999-4999-8999-999999999999';

describe('AdminApprovalService unit validation and authorization', () => {
  const unusedDb = {
    transaction: jest.fn(),
  } as unknown as Database;
  const service = new AdminApprovalService(unusedDb, new ModerationPersistence());

  const traveler: Principal = { id: UUID_1, role: 'TRAVELER' };
  const provider: Principal = { id: UUID_1, role: 'PROVIDER' };
  const admin: Principal = { id: UUID_1, role: 'ADMIN' };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('denies TRAVELER and PROVIDER callers before touching the database', async () => {
    for (const principal of [traveler, provider]) {
      await expect(
        service.listProfiles(principal, { page: 1, pageSize: 20 }),
      ).rejects.toMatchObject({ status: 403 });
      await expect(
        service.decideProfile(principal, UUID_1, { expectedVersion: 1, action: 'APPROVE' }),
      ).rejects.toMatchObject({ status: 403 });
      await expect(
        service.decideService(principal, UUID_1, {
          expectedVersion: 1,
          action: 'REJECT',
          reason: 'Incomplete details',
        }),
      ).rejects.toMatchObject({ status: 403 });
    }
    expect(unusedDb.transaction).not.toHaveBeenCalled();
  });

  it('rejects blank rejection reasons, blank supplied approval reasons, and invalid versions', async () => {
    for (const bad of [
      { expectedVersion: 1, action: 'REJECT' as const },
      { expectedVersion: 1, action: 'REJECT' as const, reason: '' },
      { expectedVersion: 1, action: 'REJECT' as const, reason: '   \t\n ' },
      { expectedVersion: 1, action: 'APPROVE' as const, reason: '   ' },
      { expectedVersion: 1, action: 'APPROVE' as const, reason: 'bad\0reason' },
      { expectedVersion: 0, action: 'APPROVE' as const },
      { expectedVersion: 1.5, action: 'APPROVE' as const },
    ]) {
      await expect(service.decideProfile(admin, UUID_1, bad)).rejects.toMatchObject({
        status: 400,
      });
      await expect(service.decideService(admin, UUID_1, bad)).rejects.toMatchObject({
        status: 400,
      });
    }
    expect(unusedDb.transaction).not.toHaveBeenCalled();
  });

  it('returns 404 for malformed target identifiers without opening a transaction', async () => {
    await expect(
      service.decideProfile(admin, 'not-a-uuid', { expectedVersion: 1, action: 'APPROVE' }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      service.decideService(admin, 'not-a-uuid', { expectedVersion: 1, action: 'APPROVE' }),
    ).rejects.toMatchObject({ status: 404 });
    expect(unusedDb.transaction).not.toHaveBeenCalled();
  });
});

databaseDescribe('Admin approval PostgreSQL integration (US025-US026)', () => {
  let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
  let app: INestApplication;
  let origin: string;
  let catalogDiscovery: CatalogDiscoveryService;
  let adminService: AdminApprovalService;
  let failNextAudit = false;
  const originalOrigin = process.env.APP_ORIGIN;
  const originalSecret = process.env.AUTH_SECRET;

  const digest = (token: string) => createHash('sha256').update(token).digest('hex');

  async function createUserAndSession(
    email: string,
    role: 'TRAVELER' | 'PROVIDER' | 'ADMIN' = 'TRAVELER',
  ) {
    const id = randomUUID();
    await fixture.pool.query(
      `insert into users (id, email, display_name, password_hash, auth_method, email_verified_at, role)
       values ($1, $2, $3, 'test-password-hash', 'password', now(), $4)`,
      [id, email.toLowerCase(), email.split('@')[0].slice(0, 20), role],
    );
    const token = randomBytes(32).toString('base64url');
    await fixture.pool.query(
      `insert into sessions (user_id, token_hash, expires_at)
       values ($1, $2, now() + interval '1 day')`,
      [id, digest(token)],
    );
    return {
      id,
      token,
      cookie: `vivu.sid=${token}`,
    };
  }

  async function insertProfile(
    ownerUserId: string,
    overrides: Partial<{
      businessName: string;
      address: string;
      contactEmail: string;
      websiteUrl: string | null;
      phone: string | null;
      photoUrls: string[];
      status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED';
      version: number;
      lastDecisionReason: string | null;
    }> = {},
  ) {
    const {
      rows: [row],
    } = await fixture.pool.query<{ id: string; version: number; status: string }>(
      `insert into provider_profiles (
        owner_user_id,
        business_name,
        address,
        contact_email,
        website_url,
        phone,
        photo_urls,
        status,
        version,
        last_decision_reason
      ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      returning id, version, status`,
      [
        ownerUserId,
        overrides.businessName ?? 'Hanoi Heritage Kitchen',
        overrides.address ?? '12 Hang Bac, Hoan Kiem, Ha Noi',
        overrides.contactEmail ?? 'owner@heritage.vn',
        overrides.websiteUrl !== undefined ? overrides.websiteUrl : 'https://heritage.vn',
        overrides.phone !== undefined ? overrides.phone : '+842412345678',
        overrides.photoUrls ?? ['https://cdn.heritage.vn/storefront.jpg'],
        overrides.status ?? 'PENDING',
        overrides.version ?? 2,
        overrides.lastDecisionReason ?? null,
      ],
    );
    return row;
  }

  async function insertListing(
    providerProfileId: string,
    overrides: Partial<{
      name: string;
      kind: 'RESTAURANT' | 'HOTEL';
      region: string;
      address: string;
      description: string;
      websiteUrl: string | null;
      phone: string | null;
      menuItems: Array<{ name: string; priceVnd: number }> | null;
      indicativeNightlyPriceVnd: number | null;
      photoUrls: string[];
      status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'ARCHIVED';
      visibility: 'VISIBLE' | 'HIDDEN';
      version: number;
      discoveryRecordId: string | null;
      goongMatchChoice: 'UNDECIDED' | 'LINK_GOONG' | 'NEW_PLACE';
      linkedGoongPlaceId: string | null;
    }> = {},
  ) {
    const kind = overrides.kind ?? 'RESTAURANT';
    const menuItems =
      overrides.menuItems !== undefined
        ? overrides.menuItems
        : kind === 'RESTAURANT'
          ? [
              { name: 'Pho Bo', priceVnd: 65000 },
              { name: 'Bun Cha', priceVnd: 75000 },
            ]
          : null;
    const nightly =
      overrides.indicativeNightlyPriceVnd !== undefined
        ? overrides.indicativeNightlyPriceVnd
        : kind === 'HOTEL'
          ? 1200000
          : null;
    const {
      rows: [row],
    } = await fixture.pool.query<{
      id: string;
      version: number;
      status: string;
      visibility: string;
    }>(
      `insert into service_listings (
        provider_profile_id,
        discovery_record_id,
        name,
        kind,
        region,
        address,
        description,
        website_url,
        phone,
        menu_items,
        indicative_nightly_price_vnd,
        photo_urls,
        status,
        visibility,
        version,
        goong_match_choice,
        linked_goong_place_id
      ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12, $13, $14, $15, $16, $17)
      returning id, version, status, visibility`,
      [
        providerProfileId,
        overrides.discoveryRecordId ?? null,
        overrides.name ?? 'Pho Gia Truyen Hang Bac',
        kind,
        overrides.region ?? 'Hà Nội',
        overrides.address ?? '12 Hang Bac, Hoan Kiem, Ha Noi',
        overrides.description ?? 'Traditional northern beef noodle soup in the Old Quarter.',
        overrides.websiteUrl !== undefined ? overrides.websiteUrl : 'https://heritage.vn/pho',
        overrides.phone !== undefined ? overrides.phone : '+842412345678',
        menuItems ? JSON.stringify(menuItems) : null,
        nightly,
        overrides.photoUrls ?? ['https://cdn.heritage.vn/pho.jpg'],
        overrides.status ?? 'PENDING',
        overrides.visibility ?? 'VISIBLE',
        overrides.version ?? 2,
        overrides.goongMatchChoice ?? 'NEW_PLACE',
        overrides.linkedGoongPlaceId ?? null,
      ],
    );
    return row;
  }

  function requestJson(
    path: string,
    options: {
      method?: string;
      cookie?: string;
      body?: unknown;
      includeCsrf?: boolean;
      originHeader?: string;
    } = {},
  ) {
    const method = options.method ?? 'GET';
    const headers: Record<string, string> = {};
    if (options.cookie) headers.Cookie = options.cookie;
    if (method !== 'GET') {
      headers['Content-Type'] = 'application/json';
      if (options.includeCsrf !== false) {
        headers.Origin = options.originHeader ?? origin;
        headers['X-ViVu-Request'] = '1';
      }
    }
    return fetch(`${origin}${path}`, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  }

  beforeAll(async () => {
    process.env.AUTH_SECRET = 'admin-approval-integration-secret-at-least-32-bytes';
    fixture = await isolatedDatabase();
    await migrate(fixture.pool);

    const realPersistence = new ModerationPersistence();
    const controllablePersistence: ModerationPersistence = {
      recordAudit(client: PoolClient, entry, conflictCode) {
        if (failNextAudit) {
          failNextAudit = false;
          throw new Error('Injected audit write failure');
        }
        return realPersistence.recordAudit(client, entry, conflictCode);
      },
      advanceReviewSet(client: PoolClient, recordId: string) {
        return realPersistence.advanceReviewSet(client, recordId);
      },
    };

    const testDb = new Database(fixture.pool);
    testDb.onModuleDestroy = async () => {};

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(Database)
      .useValue(testDb)
      .overrideProvider(ModerationPersistence)
      .useValue(controllablePersistence)
      .compile();

    app = moduleRef.createNestApplication();
    const port = 34000 + Math.floor(Math.random() * 5000);
    origin = `http://127.0.0.1:${port}`;
    process.env.APP_ORIGIN = origin;
    configureApp(app);
    await app.listen(port, '127.0.0.1');

    catalogDiscovery = app.get(CatalogDiscoveryService);
    adminService = app.get(AdminApprovalService);
  });

  afterAll(async () => {
    if (app) await app.close();
    if (fixture) await fixture.close();
    if (originalOrigin === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = originalOrigin;
    if (originalSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = originalSecret;
  });

  beforeEach(async () => {
    failNextAudit = false;
    await fixture.pool.query(
      'truncate users, discovery_records, decision_audit, auth_rate_limits cascade',
    );
  });

  it('enforces authentication (401), Admin role (403), and CSRF (403) across approval endpoints (US025-AC02)', async () => {
    const admin = await createUserAndSession('admin@vivu.vn', 'ADMIN');
    const traveler = await createUserAndSession('traveler@vivu.vn', 'TRAVELER');
    const provider = await createUserAndSession('provider@vivu.vn', 'PROVIDER');
    const profile = await insertProfile(traveler.id, { status: 'PENDING', version: 2 });
    const listing = await insertListing(profile.id, { status: 'PENDING', version: 2 });

    expect((await requestJson('/api/admin/providers')).status).toBe(401);
    expect((await requestJson('/api/admin/services')).status).toBe(401);
    expect(
      (
        await requestJson(`/api/admin/providers/${profile.id}/decisions`, {
          method: 'POST',
          body: { expectedVersion: 2, action: 'APPROVE' },
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await requestJson(`/api/admin/services/${listing.id}/decisions`, {
          method: 'POST',
          body: { expectedVersion: 2, action: 'APPROVE' },
        })
      ).status,
    ).toBe(401);

    for (const nonAdmin of [traveler, provider]) {
      expect((await requestJson('/api/admin/providers', { cookie: nonAdmin.cookie })).status).toBe(
        403,
      );
      expect((await requestJson('/api/admin/services', { cookie: nonAdmin.cookie })).status).toBe(
        403,
      );
      expect(
        (
          await requestJson(`/api/admin/providers/${profile.id}/decisions`, {
            method: 'POST',
            cookie: nonAdmin.cookie,
            body: { expectedVersion: 2, action: 'APPROVE' },
          })
        ).status,
      ).toBe(403);
      expect(
        (
          await requestJson(`/api/admin/services/${listing.id}/decisions`, {
            method: 'POST',
            cookie: nonAdmin.cookie,
            body: { expectedVersion: 2, action: 'APPROVE' },
          })
        ).status,
      ).toBe(403);
    }

    // Missing CSRF header/origin on Admin writes must be denied.
    for (const path of [
      `/api/admin/providers/${profile.id}/decisions`,
      `/api/admin/services/${listing.id}/decisions`,
    ]) {
      const csrfRes = await requestJson(path, {
        method: 'POST',
        cookie: admin.cookie,
        includeCsrf: false,
        body: { expectedVersion: 2, action: 'APPROVE' },
      });
      expect(csrfRes.status).toBe(403);
      expect((await csrfRes.json()).code).toBe('CSRF_REJECTED');
    }

    // No state change or audit row was created by denied requests.
    const dbProfile = (
      await fixture.pool.query('select status, version from provider_profiles where id = $1', [
        profile.id,
      ])
    ).rows[0];
    expect(dbProfile).toEqual({ status: 'PENDING', version: 2 });
    const dbListing = (
      await fixture.pool.query('select status, version from service_listings where id = $1', [
        listing.id,
      ])
    ).rows[0];
    expect(dbListing).toEqual({ status: 'PENDING', version: 2 });
    expect(
      (await fixture.pool.query('select count(*)::int as c from decision_audit')).rows[0].c,
    ).toBe(0);
  });

  it('lists non-draft provider profiles and atomically approves a Traveler into PROVIDER while keeping unapproved listings nonpublic (US025-AC01, US025-AC03, US025-AC05)', async () => {
    const admin = await createUserAndSession('admin@vivu.vn', 'ADMIN');
    const applicant = await createUserAndSession('applicant@vivu.vn', 'TRAVELER');
    const otherTraveler = await createUserAndSession('other@vivu.vn', 'TRAVELER');
    const draftOwner = await createUserAndSession('draft@vivu.vn', 'TRAVELER');

    const pendingProfile = await insertProfile(applicant.id, { status: 'PENDING', version: 2 });
    await insertProfile(draftOwner.id, {
      businessName: 'Private Draft Shop',
      status: 'DRAFT',
      version: 1,
    });
    const unapprovedListing = await insertListing(pendingProfile.id, {
      name: 'Unapproved Pending Bistro',
      status: 'PENDING',
      version: 2,
    });

    // Other traveler creates a private trip to verify promoted Provider cannot read it.
    const otherTripRes = await requestJson('/api/trips', {
      method: 'POST',
      cookie: otherTraveler.cookie,
      body: {
        title: 'Private Trip',
        destination: 'Hue',
        startDate: '2026-12-20',
        endDate: '2026-12-22',
        timezone: 'Asia/Ho_Chi_Minh',
      },
    });
    expect(otherTripRes.status).toBe(201);
    const otherTripId = (await otherTripRes.json()).id as string;

    // Queue excludes DRAFT profiles and rejects ?status=DRAFT.
    const badFilter = await requestJson('/api/admin/providers?status=DRAFT', {
      cookie: admin.cookie,
    });
    expect(badFilter.status).toBe(400);

    const queueRes = await requestJson('/api/admin/providers?status=PENDING', {
      cookie: admin.cookie,
    });
    expect(queueRes.status).toBe(200);
    const queue = await queueRes.json();
    expect(queue.total).toBe(1);
    expect(queue.page).toBe(1);
    expect(queue.items[0]).toMatchObject({
      id: pendingProfile.id,
      ownerUserId: applicant.id,
      status: 'PENDING',
      version: 2,
    });

    // Admin approves the pending profile.
    const approveRes = await requestJson(`/api/admin/providers/${pendingProfile.id}/decisions`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { expectedVersion: 2, action: 'APPROVE', reason: 'Verified registration' },
    });
    expect(approveRes.status).toBe(200);
    const decision = await approveRes.json();
    expect(decision).toMatchObject({
      targetId: pendingProfile.id,
      version: 3,
      audit: {
        actorUserId: admin.id,
        targetType: 'PROFILE',
        targetId: pendingProfile.id,
        targetVersion: 2,
        action: 'APPROVE',
        reason: 'Verified registration',
        previousState: 'PENDING',
        resultingState: 'APPROVED',
      },
    });
    expect(Date.parse(decision.audit.decidedAt)).not.toBeNaN();

    // US025-AC05: Applicant is immediately PROVIDER on live session, retains Traveler capabilities,
    // still cannot access Admin routes or other user's private Trips.
    const meRes = await requestJson('/api/v1/me', { cookie: applicant.cookie });
    expect(meRes.status).toBe(200);
    expect((await meRes.json()).role).toBe('PROVIDER');

    const ownTripRes = await requestJson('/api/trips', {
      method: 'POST',
      cookie: applicant.cookie,
      body: {
        title: 'Provider Personal Trip',
        destination: 'Da Nang',
        startDate: '2026-12-20',
        endDate: '2026-12-22',
        timezone: 'Asia/Ho_Chi_Minh',
      },
    });
    expect(ownTripRes.status).toBe(201);

    expect(
      (await requestJson(`/api/trips/${otherTripId}`, { cookie: applicant.cookie })).status,
    ).toBe(404);
    expect((await requestJson('/api/admin/providers', { cookie: applicant.cookie })).status).toBe(
      403,
    );

    // US025-AC03: Unapproved listing remains nonpublic in discovery.
    const discoveryRes = await requestJson('/api/v1/discovery/records', {
      cookie: applicant.cookie,
    });
    expect(discoveryRes.status).toBe(200);
    const discovery = await discoveryRes.json();
    expect(discovery.total).toBe(0);
    expect(discovery.items).toEqual([]);
    expect(await catalogDiscovery.listEligibleForSearch()).toEqual([]);
    const listingRow = (
      await fixture.pool.query(
        'select status, discovery_record_id from service_listings where id=$1',
        [unapprovedListing.id],
      )
    ).rows[0];
    expect(listingRow).toEqual({ status: 'PENDING', discovery_record_id: null });
  });

  it('rejects profiles with a required reason, blocks blank/nonpending/stale decisions, and never downgrades existing Admins (US025-AC01, US025-AC05, US025-AC06)', async () => {
    const admin = await createUserAndSession('admin@vivu.vn', 'ADMIN');
    const adminApplicant = await createUserAndSession('admin-applicant@vivu.vn', 'ADMIN');
    const traveler = await createUserAndSession('reject-me@vivu.vn', 'TRAVELER');

    const travelerProfile = await insertProfile(traveler.id, { status: 'PENDING', version: 2 });
    const adminProfile = await insertProfile(adminApplicant.id, { status: 'PENDING', version: 2 });

    // Blank rejection reason -> 400, no audit or state change.
    const blankReject = await requestJson(`/api/admin/providers/${travelerProfile.id}/decisions`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { expectedVersion: 2, action: 'REJECT', reason: '   ' },
    });
    expect(blankReject.status).toBe(400);

    // Stale version -> 409.
    const stale = await requestJson(`/api/admin/providers/${travelerProfile.id}/decisions`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { expectedVersion: 1, action: 'REJECT', reason: 'Missing address proof' },
    });
    expect(stale.status).toBe(409);

    // Valid rejection -> 200, role stays TRAVELER.
    const rejected = await requestJson(`/api/admin/providers/${travelerProfile.id}/decisions`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { expectedVersion: 2, action: 'REJECT', reason: 'Missing address proof' },
    });
    expect(rejected.status).toBe(200);
    expect((await rejected.json()).audit).toMatchObject({
      action: 'REJECT',
      reason: 'Missing address proof',
      previousState: 'PENDING',
      resultingState: 'REJECTED',
    });
    expect(
      (await fixture.pool.query('select role from users where id = $1', [traveler.id])).rows[0]
        .role,
    ).toBe('TRAVELER');

    // Deciding again on non-pending (REJECTED) profile with current version -> 409, no extra audit.
    const nonPending = await requestJson(`/api/admin/providers/${travelerProfile.id}/decisions`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { expectedVersion: 3, action: 'APPROVE' },
    });
    expect(nonPending.status).toBe(409);

    // DRAFT profile -> 409 INVALID_STATE_TRANSITION, missing valid UUID -> 404, zero extra audits.
    const draftApplicant = await createUserAndSession('draft-applicant@vivu.vn', 'TRAVELER');
    const draftProfile = await insertProfile(draftApplicant.id, { status: 'DRAFT', version: 1 });
    const draftDecide = await requestJson(`/api/admin/providers/${draftProfile.id}/decisions`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { expectedVersion: 1, action: 'APPROVE' },
    });
    expect(draftDecide.status).toBe(409);
    expect((await draftDecide.json()).code).toBe('INVALID_STATE_TRANSITION');
    expect(
      (
        await requestJson(`/api/admin/providers/${UUID_MISSING}/decisions`, {
          method: 'POST',
          cookie: admin.cookie,
          body: { expectedVersion: 1, action: 'APPROVE' },
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await fixture.pool.query(
          'select count(*)::int as c from decision_audit where target_id in ($1, $2)',
          [travelerProfile.id, draftProfile.id],
        )
      ).rows[0].c,
    ).toBe(1);

    // Approving an Admin's own profile preserves ADMIN role (never downgrades to PROVIDER).
    const adminApprove = await requestJson(`/api/admin/providers/${adminProfile.id}/decisions`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { expectedVersion: 2, action: 'APPROVE' },
    });
    expect(adminApprove.status).toBe(200);
    expect(
      (await fixture.pool.query('select role from users where id = $1', [adminApplicant.id]))
        .rows[0].role,
    ).toBe('ADMIN');
  });

  it('commits exactly one concurrent profile decision and rolls back profile and role grant on audit failure (US025-AC04)', async () => {
    const adminA = await createUserAndSession('admin-a@vivu.vn', 'ADMIN');
    const adminB = await createUserAndSession('admin-b@vivu.vn', 'ADMIN');
    const applicant = await createUserAndSession('race-applicant@vivu.vn', 'TRAVELER');
    const rollbackApplicant = await createUserAndSession('rollback-applicant@vivu.vn', 'TRAVELER');

    const raceProfile = await insertProfile(applicant.id, { status: 'PENDING', version: 2 });
    const [resA, resB] = await Promise.all([
      requestJson(`/api/admin/providers/${raceProfile.id}/decisions`, {
        method: 'POST',
        cookie: adminA.cookie,
        body: { expectedVersion: 2, action: 'APPROVE' },
      }),
      requestJson(`/api/admin/providers/${raceProfile.id}/decisions`, {
        method: 'POST',
        cookie: adminB.cookie,
        body: { expectedVersion: 2, action: 'REJECT', reason: 'Concurrent rejection' },
      }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const audits = (
      await fixture.pool.query('select * from decision_audit where target_id = $1', [
        raceProfile.id,
      ])
    ).rows;
    expect(audits).toHaveLength(1);
    const dbProfile = (
      await fixture.pool.query('select status, version from provider_profiles where id = $1', [
        raceProfile.id,
      ])
    ).rows[0];
    expect(dbProfile.version).toBe(3);
    expect(dbProfile.status).toBe(audits[0].resulting_state);
    const expectedRole = audits[0].action === 'APPROVE' ? 'PROVIDER' : 'TRAVELER';
    expect(
      (await fixture.pool.query('select role from users where id = $1', [applicant.id])).rows[0]
        .role,
    ).toBe(expectedRole);

    // Inject audit write failure: profile status/version AND users.role must roll back atomically.
    const rollbackProfile = await insertProfile(rollbackApplicant.id, {
      status: 'PENDING',
      version: 2,
    });
    failNextAudit = true;
    await expect(
      adminService.decideProfile({ id: adminA.id, role: 'ADMIN' }, rollbackProfile.id, {
        expectedVersion: 2,
        action: 'APPROVE',
      }),
    ).rejects.toThrow('Injected audit write failure');

    expect(
      (
        await fixture.pool.query('select status, version from provider_profiles where id = $1', [
          rollbackProfile.id,
        ])
      ).rows[0],
    ).toEqual({ status: 'PENDING', version: 2 });
    expect(
      (await fixture.pool.query('select role from users where id = $1', [rollbackApplicant.id]))
        .rows[0].role,
    ).toBe('TRAVELER');
    expect(
      (
        await fixture.pool.query(
          'select count(*)::int as c from decision_audit where target_id=$1',
          [rollbackProfile.id],
        )
      ).rows[0].c,
    ).toBe(0);
  });

  it('enforces parent profile approval, publishes approved visible listings, excludes ineligible listings, and preserves HIDDEN visibility on re-approval (US026-AC01, US026-AC04, US026-AC05)', async () => {
    const admin = await createUserAndSession('admin@vivu.vn', 'ADMIN');
    const owner = await createUserAndSession('owner@vivu.vn', 'TRAVELER');

    const profile = await insertProfile(owner.id, { status: 'PENDING', version: 2 });
    const restaurant = await insertListing(profile.id, {
      name: 'Pho Bo Truyen Thong',
      kind: 'RESTAURANT',
      region: 'Hà Nội',
      status: 'PENDING',
      visibility: 'VISIBLE',
      version: 2,
    });
    const hotel = await insertListing(profile.id, {
      name: 'Hoan Kiem Boutique Hotel',
      kind: 'HOTEL',
      region: 'Hà Nội',
      status: 'PENDING',
      visibility: 'VISIBLE',
      indicativeNightlyPriceVnd: 1450000,
      version: 2,
    });
    const hiddenResubmitted = await insertListing(profile.id, {
      name: 'Hidden Corrected Eatery',
      kind: 'RESTAURANT',
      region: 'Hà Nội',
      status: 'PENDING',
      visibility: 'HIDDEN',
      version: 4,
    });
    await insertListing(profile.id, {
      name: 'Private Draft Listing',
      status: 'DRAFT',
      version: 1,
    });

    // Listing queue excludes DRAFT, rejects ?status=DRAFT (400), supports visibility/pagination,
    // and returns providerProfileStatus + category-specific fields.
    expect(
      (await requestJson('/api/admin/services?status=DRAFT', { cookie: admin.cookie })).status,
    ).toBe(400);
    const hiddenQueue = await (
      await requestJson('/api/admin/services?visibility=HIDDEN', { cookie: admin.cookie })
    ).json();
    expect(hiddenQueue.total).toBe(1);
    expect(hiddenQueue.items[0].id).toBe(hiddenResubmitted.id);

    const pagedQueue = await (
      await requestJson('/api/admin/services?status=PENDING&page=2&pageSize=1', {
        cookie: admin.cookie,
      })
    ).json();
    expect(pagedQueue.total).toBe(3);
    expect(pagedQueue.page).toBe(2);
    expect(pagedQueue.items).toHaveLength(1);

    const queueRes = await requestJson('/api/admin/services?status=PENDING', {
      cookie: admin.cookie,
    });
    expect(queueRes.status).toBe(200);
    const queue = await queueRes.json();
    expect(queue.total).toBe(3);
    const hotelItem = queue.items.find((item: { id: string }) => item.id === hotel.id);
    expect(hotelItem.providerProfileStatus).toBe('PENDING');
    expect(hotelItem.indicativeNightlyPriceVnd).toBe(1450000);
    expect(hotelItem.menuItems).toBeUndefined();
    const restItem = queue.items.find((item: { id: string }) => item.id === restaurant.id);
    expect(restItem.providerProfileStatus).toBe('PENDING');
    expect(restItem.menuItems).toEqual([
      { name: 'Pho Bo', priceVnd: 65000 },
      { name: 'Bun Cha', priceVnd: 75000 },
    ]);
    expect(restItem.indicativeNightlyPriceVnd).toBeUndefined();

    // Missing UUID -> 404; blank reject reason -> 400; DRAFT listing -> 409 without mutations.
    expect(
      (
        await requestJson(`/api/admin/services/${UUID_MISSING}/decisions`, {
          method: 'POST',
          cookie: admin.cookie,
          body: { expectedVersion: 1, action: 'APPROVE' },
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await requestJson(`/api/admin/services/${hotel.id}/decisions`, {
          method: 'POST',
          cookie: admin.cookie,
          body: { expectedVersion: 2, action: 'REJECT', reason: '   ' },
        })
      ).status,
    ).toBe(400);

    // Cannot approve listing while parent profile is still PENDING.
    const blockedApprove = await requestJson(`/api/admin/services/${restaurant.id}/decisions`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { expectedVersion: 2, action: 'APPROVE' },
    });
    expect(blockedApprove.status).toBe(409);
    expect((await blockedApprove.json()).code).toBe('PARENT_PROFILE_NOT_APPROVED');

    // Approve parent profile first.
    expect(
      (
        await requestJson(`/api/admin/providers/${profile.id}/decisions`, {
          method: 'POST',
          cookie: admin.cookie,
          body: { expectedVersion: 2, action: 'APPROVE' },
        })
      ).status,
    ).toBe(200);

    // US026-AC01: Approve visible pending restaurant -> becomes eligible in discovery.
    const approveRest = await requestJson(`/api/admin/services/${restaurant.id}/decisions`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { expectedVersion: 2, action: 'APPROVE' },
    });
    expect(approveRest.status).toBe(200);
    const restDecision = await approveRest.json();
    expect(restDecision).toMatchObject({
      targetId: restaurant.id,
      version: 3,
      audit: {
        actorUserId: admin.id,
        targetType: 'LISTING',
        targetId: restaurant.id,
        targetVersion: 2,
        action: 'APPROVE',
        previousState: 'PENDING',
        resultingState: 'APPROVED',
      },
    });

    const discoveryList = await (
      await requestJson('/api/v1/discovery/records?region=H%C3%A0%20N%E1%BB%99i', {
        cookie: owner.cookie,
      })
    ).json();
    expect(discoveryList.total).toBe(1);
    expect(discoveryList.items[0].name).toBe('Pho Bo Truyen Thong');
    const discoveryId = discoveryList.items[0].id as string;
    expect(
      (await requestJson(`/api/v1/discovery/${discoveryId}`, { cookie: owner.cookie })).status,
    ).toBe(200);
    expect((await catalogDiscovery.listEligibleForSearch()).map((item) => item.id)).toEqual([
      discoveryId,
    ]);

    // US026-AC01 rejection: Reject pending hotel with reason -> never published.
    const rejectHotel = await requestJson(`/api/admin/services/${hotel.id}/decisions`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { expectedVersion: 2, action: 'REJECT', reason: 'Unclear address details' },
    });
    expect(rejectHotel.status).toBe(200);
    expect((await rejectHotel.json()).audit).toMatchObject({
      action: 'REJECT',
      reason: 'Unclear address details',
      resultingState: 'REJECTED',
    });

    // US026-AC05: Approve a HIDDEN resubmitted listing -> status becomes APPROVED, visibility stays HIDDEN,
    // and discovery withholds it until a separate restore decision.
    const approveHidden = await requestJson(
      `/api/admin/services/${hiddenResubmitted.id}/decisions`,
      {
        method: 'POST',
        cookie: admin.cookie,
        body: { expectedVersion: 4, action: 'APPROVE' },
      },
    );
    expect(approveHidden.status).toBe(200);
    const hiddenDb = (
      await fixture.pool.query(
        'select status, visibility, discovery_record_id from service_listings where id = $1',
        [hiddenResubmitted.id],
      )
    ).rows[0];
    expect(hiddenDb.status).toBe('APPROVED');
    expect(hiddenDb.visibility).toBe('HIDDEN');
    expect(hiddenDb.discovery_record_id).toBeTruthy();
    expect(
      (
        await requestJson(`/api/v1/discovery/${hiddenDb.discovery_record_id}`, {
          cookie: owner.cookie,
        })
      ).status,
    ).toBe(404);

    // US026-AC04: If parent profile loses approval OR listing becomes HIDDEN or ARCHIVED,
    // discovery list/count, NL retrieval, and direct detail (404) all exclude it immediately.
    await fixture.pool.query("update provider_profiles set status = 'DRAFT' where id = $1", [
      profile.id,
    ]);
    const afterProfileDraft = await (
      await requestJson('/api/v1/discovery/records', { cookie: owner.cookie })
    ).json();
    expect(afterProfileDraft.total).toBe(0);
    expect(
      (await requestJson(`/api/v1/discovery/${discoveryId}`, { cookie: owner.cookie })).status,
    ).toBe(404);
    expect(await catalogDiscovery.listEligibleForSearch()).toEqual([]);

    // Restore parent approval, then hide listing -> still excluded.
    await fixture.pool.query("update provider_profiles set status = 'APPROVED' where id = $1", [
      profile.id,
    ]);
    await fixture.pool.query("update service_listings set visibility = 'HIDDEN' where id = $1", [
      restaurant.id,
    ]);
    expect(
      (await requestJson(`/api/v1/discovery/${discoveryId}`, { cookie: owner.cookie })).status,
    ).toBe(404);

    // Restore visibility, then archive listing -> still excluded.
    await fixture.pool.query(
      "update service_listings set visibility = 'VISIBLE', status = 'ARCHIVED' where id = $1",
      [restaurant.id],
    );
    expect(
      (await requestJson(`/api/v1/discovery/${discoveryId}`, { cookie: owner.cookie })).status,
    ).toBe(404);
    expect(await catalogDiscovery.listEligibleForSearch()).toEqual([]);
  });

  it('commits exactly one concurrent listing decision and rolls back listing publication on audit failure (US026-AC06)', async () => {
    const adminA = await createUserAndSession('admin-l1@vivu.vn', 'ADMIN');
    const adminB = await createUserAndSession('admin-l2@vivu.vn', 'ADMIN');
    const owner = await createUserAndSession('listing-owner@vivu.vn', 'PROVIDER');

    const profile = await insertProfile(owner.id, { status: 'APPROVED', version: 3 });
    const raceListing = await insertListing(profile.id, {
      name: 'Concurrent Listing',
      status: 'PENDING',
      visibility: 'VISIBLE',
      version: 2,
    });

    const [resA, resB] = await Promise.all([
      requestJson(`/api/admin/services/${raceListing.id}/decisions`, {
        method: 'POST',
        cookie: adminA.cookie,
        body: { expectedVersion: 2, action: 'APPROVE' },
      }),
      requestJson(`/api/admin/services/${raceListing.id}/decisions`, {
        method: 'POST',
        cookie: adminB.cookie,
        body: { expectedVersion: 2, action: 'REJECT', reason: 'Concurrent listing reject' },
      }),
    ]);

    expect([resA.status, resB.status].sort((a, b) => a - b)).toEqual([200, 409]);
    const audits = (
      await fixture.pool.query('select * from decision_audit where target_id = $1', [
        raceListing.id,
      ])
    ).rows;
    expect(audits).toHaveLength(1);
    const dbListing = (
      await fixture.pool.query('select status, version from service_listings where id = $1', [
        raceListing.id,
      ])
    ).rows[0];
    expect(dbListing.version).toBe(3);
    expect(dbListing.status).toBe(audits[0].resulting_state);

    // Inject audit write failure on listing approval -> zero unaudited public exposure.
    const rollbackListing = await insertListing(profile.id, {
      name: 'Rollback Listing',
      status: 'PENDING',
      visibility: 'VISIBLE',
      version: 2,
    });
    failNextAudit = true;
    await expect(
      adminService.decideService({ id: adminA.id, role: 'ADMIN' }, rollbackListing.id, {
        expectedVersion: 2,
        action: 'APPROVE',
      }),
    ).rejects.toThrow('Injected audit write failure');

    const rolledBack = (
      await fixture.pool.query(
        'select status, version, discovery_record_id from service_listings where id = $1',
        [rollbackListing.id],
      )
    ).rows[0];
    expect(rolledBack).toEqual({ status: 'PENDING', version: 2, discovery_record_id: null });
    expect(
      (
        await fixture.pool.query(
          'select count(*)::int as c from discovery_records where provider_id = $1',
          [`provider:${rollbackListing.id}`],
        )
      ).rows[0].c,
    ).toBe(0);
    expect(
      (
        await fixture.pool.query(
          'select count(*)::int as c from decision_audit where target_id=$1',
          [rollbackListing.id],
        )
      ).rows[0].c,
    ).toBe(0);
  });

  it('links confirmed LINK_GOONG listings non-destructively, blocks duplicate active links, falls back when unseeded, and withdraws rejected provider records (US026-AC01, AC02, AC04)', async () => {
    const admin = await createUserAndSession('admin-goong@vivu.vn', 'ADMIN');
    const owner1 = await createUserAndSession('owner-goong-1@vivu.vn', 'PROVIDER');
    const owner2 = await createUserAndSession('owner-goong-2@vivu.vn', 'PROVIDER');
    const profile1 = await insertProfile(owner1.id, { status: 'APPROVED', version: 2 });
    const profile2 = await insertProfile(owner2.id, { status: 'APPROVED', version: 2 });

    const goongRecordId = randomUUID();
    await fixture.pool.query(
      `insert into discovery_records
        (id, provider_id, name, kind, region, address, lat, lng, categories, indicative_price, website_url, phone, source_url, fetched_at, search_text, eligible)
       values
        ($1, 'curated:goong-match-1', 'Base Goong Bistro', 'RESTAURANT', 'Đà Nẵng', '10 Bach Dang', 16.06, 108.22, array['catering'], 90000, 'https://base-goong.example.com', '+842363000111', 'https://catalog.example.com/1', now(), 'base goong bistro da nang 10 bach dang', true)`,
      [goongRecordId],
    );

    const linkedListing = await insertListing(profile1.id, {
      name: 'Provider Upgraded Bistro',
      region: 'Đà Nẵng',
      address: '10 Bach Dang Street',
      phone: null,
      websiteUrl: 'https://provider-upgraded.example.com',
      goongMatchChoice: 'LINK_GOONG',
      linkedGoongPlaceId: 'goong-match-1',
      status: 'PENDING',
      visibility: 'VISIBLE',
      version: 2,
    });
    const duplicateLinkedListing = await insertListing(profile2.id, {
      name: 'Duplicate Claim Bistro',
      region: 'Đà Nẵng',
      goongMatchChoice: 'LINK_GOONG',
      linkedGoongPlaceId: 'goong-match-1',
      status: 'PENDING',
      visibility: 'VISIBLE',
      version: 2,
    });
    const unseededGoongListing = await insertListing(profile2.id, {
      name: 'Unseeded Goong Cafe',
      region: 'Hà Giang',
      goongMatchChoice: 'LINK_GOONG',
      linkedGoongPlaceId: 'goong-not-in-db',
      status: 'PENDING',
      visibility: 'VISIBLE',
      version: 2,
    });

    // Approving linkedListing links to goongRecordId WITHOUT mutating the base Goong row.
    const approveLinked = await requestJson(`/api/admin/services/${linkedListing.id}/decisions`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { expectedVersion: 2, action: 'APPROVE' },
    });
    expect(approveLinked.status).toBe(200);

    const dbLinked = (
      await fixture.pool.query(
        'select status, discovery_record_id, version from service_listings where id = $1',
        [linkedListing.id],
      )
    ).rows[0];
    expect(dbLinked).toEqual({
      status: 'APPROVED',
      discovery_record_id: goongRecordId,
      version: 3,
    });
    // Base Goong row stays untouched in discovery_records.
    const baseRow = (
      await fixture.pool.query('select name, address, phone from discovery_records where id = $1', [
        goongRecordId,
      ])
    ).rows[0];
    expect(baseRow).toEqual({
      name: 'Base Goong Bistro',
      address: '10 Bach Dang',
      phone: '+842363000111',
    });

    // Public catalog overlays Provider name/website while falling back to Goong phone.
    const detailOverlaid = await (
      await requestJson(`/api/v1/discovery/${goongRecordId}`, { cookie: owner1.cookie })
    ).json();
    expect(detailOverlaid).toMatchObject({
      id: goongRecordId,
      name: 'Provider Upgraded Bistro',
      websiteUrl: 'https://provider-upgraded.example.com/',
      phone: '+842363000111',
    });

    expect(
      (await catalogDiscovery.resolveGoong(['goong-match-1'])).get('goong-match-1'),
    ).toMatchObject({ id: goongRecordId, name: 'Provider Upgraded Bistro' });
    for (const q of ['phở   bò', 'nha hang', 'catering']) {
      expect((await catalogDiscovery.list({ q })).items.map((item) => item.id)).toContain(
        goongRecordId,
      );
    }

    // Second active listing targeting the same Goong record -> 409 DISCOVERY_RECORD_ALREADY_LINKED, zero mutation.
    const dupRes = await requestJson(`/api/admin/services/${duplicateLinkedListing.id}/decisions`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { expectedVersion: 2, action: 'APPROVE' },
    });
    expect(dupRes.status).toBe(409);
    expect((await dupRes.json()).code).toBe('DISCOVERY_RECORD_ALREADY_LINKED');
    expect(
      (
        await fixture.pool.query(
          'select status, version, discovery_record_id from service_listings where id = $1',
          [duplicateLinkedListing.id],
        )
      ).rows[0],
    ).toEqual({ status: 'PENDING', version: 2, discovery_record_id: null });

    // Hiding linkedListing via moderation cleanly reverts public catalog to unmodified Base Goong Bistro.
    const hideRes = await requestJson(`/api/admin/services/${linkedListing.id}/moderation`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { expectedVersion: 3, action: 'HIDE', reason: 'Temporary review' },
    });
    expect(hideRes.status).toBe(200);
    const detailReverted = await (
      await requestJson(`/api/v1/discovery/${goongRecordId}`, { cookie: owner1.cookie })
    ).json();
    expect(detailReverted).toMatchObject({
      id: goongRecordId,
      name: 'Base Goong Bistro',
      address: '10 Bach Dang',
      phone: '+842363000111',
    });

    expect((await catalogDiscovery.resolveGoong(['goong-match-1'])).size).toBe(0);
    expect((await catalogDiscovery.list({ q: 'pho bo' })).items).toEqual([]);

    // Unseeded LINK_GOONG falls back to creating provider:<id> with Ha Giang coordinates (not Hanoi).
    const approveFallback = await requestJson(
      `/api/admin/services/${unseededGoongListing.id}/decisions`,
      {
        method: 'POST',
        cookie: admin.cookie,
        body: { expectedVersion: 2, action: 'APPROVE' },
      },
    );
    expect(approveFallback.status).toBe(200);
    const fallbackRecord = (
      await fixture.pool.query(
        'select id, provider_id, lat, lng, eligible from discovery_records where provider_id = $1',
        [`provider:${unseededGoongListing.id}`],
      )
    ).rows[0];
    expect(fallbackRecord).toMatchObject({
      provider_id: `provider:${unseededGoongListing.id}`,
      eligible: true,
    });
    expect(fallbackRecord.lat).toBeCloseTo(22.8233, 2);

    // Rejecting a previously published provider:<id> listing after resubmission withdraws eligibility.
    await fixture.pool.query(
      "update service_listings set status = 'PENDING', version = 4 where id = $1",
      [unseededGoongListing.id],
    );
    const rejectResubmitted = await requestJson(
      `/api/admin/services/${unseededGoongListing.id}/decisions`,
      {
        method: 'POST',
        cookie: admin.cookie,
        body: { expectedVersion: 4, action: 'REJECT', reason: 'Menu prices incomplete' },
      },
    );
    expect(rejectResubmitted.status).toBe(200);
    expect(
      (
        await fixture.pool.query('select eligible from discovery_records where id = $1', [
          fallbackRecord.id,
        ])
      ).rows[0].eligible,
    ).toBe(false);
    expect(
      (await requestJson(`/api/v1/discovery/${fallbackRecord.id}`, { cookie: owner2.cookie }))
        .status,
    ).toBe(404);
  });
});
