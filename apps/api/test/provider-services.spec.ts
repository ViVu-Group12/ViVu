import { afterAll, beforeAll, beforeEach, expect, it, jest } from '@jest/globals';
import { randomBytes, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.js';
import { digest } from '../src/accounts/repository.js';
import { Database } from '../src/database.js';
import { CatalogDiscoveryService } from '../src/discovery/catalog-discovery.service.js';
import { migrate } from '../src/migrations.js';
import {
  PLACE_MATCH_LOOKUP,
  type PlaceMatchLookup,
} from '../src/providers/provider-services.service.js';
import { databaseDescribe, isolatedDatabase } from './db-helper.js';

databaseDescribe('US023 and US024 provider service listings and catalog integration', () => {
  let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
  let app: INestApplication;
  let base: string;
  let catalog: CatalogDiscoveryService;
  let owner1: string, owner2: string, guest: string, admin: string;
  let prof1: string, prof2: string;
  let owner1Token: string, owner2Token: string, guestToken: string;
  const origSecret = process.env.AUTH_SECRET;
  const mockLookup = jest.fn<PlaceMatchLookup['searchCandidates']>();

  beforeAll(async () => {
    process.env.AUTH_SECRET = 'test-provider-services-secret-0123456789abcdef';
    fixture = await isolatedDatabase();
    await migrate(fixture.pool);
    const db = new Database(fixture.pool);
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Database)
      .useValue({
        pool: fixture.pool,
        orm: db.orm,
        transaction: db.transaction.bind(db),
        ormTransaction: db.ormTransaction.bind(db),
      })
      .overrideProvider(PLACE_MATCH_LOOKUP)
      .useValue({ searchCandidates: mockLookup })
      .compile();
    catalog = module.get(CatalogDiscoveryService);
    app = module.createNestApplication({ logger: false, bodyParser: false });
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    base = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
    await fixture?.close();
    if (origSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = origSecret;
  });

  beforeEach(async () => {
    mockLookup.mockReset();
    await fixture.pool.query('truncate users, discovery_records, auth_rate_limits cascade');
    [owner1, owner2, guest, admin] = Array.from({ length: 4 }, () => randomUUID());
    [prof1, prof2] = [randomUUID(), randomUUID()];
    [owner1Token, owner2Token, guestToken] = Array.from({ length: 3 }, () =>
      randomBytes(32).toString('base64url'),
    );
    for (const [id, name, role] of [
      [owner1, 'Owner One', 'TRAVELER'],
      [owner2, 'Owner Two', 'TRAVELER'],
      [guest, 'Guest User', 'TRAVELER'],
      [admin, 'Admin Reviewer', 'ADMIN'],
    ] as const) {
      await fixture.pool.query(
        "insert into users(id, email, display_name, role, auth_method, password_hash, email_verified_at) values ($1,$2,$3,$4,'password','hash',now())",
        [id, `${id}@example.com`, name, role],
      );
    }
    for (const [userId, token] of [
      [owner1, owner1Token],
      [owner2, owner2Token],
      [guest, guestToken],
    ] as const) {
      await fixture.pool.query(
        "insert into sessions(user_id, token_hash, expires_at) values ($1, $2, now() + interval '1 day')",
        [userId, digest(token)],
      );
    }
    await fixture.pool.query(
      "insert into provider_profiles(id, owner_user_id, business_name, address, contact_email, status) values ($1,$2,'Bep Nha','1 Tran Phu','p1@example.com','APPROVED'),($3,$4,'Blue Sea','2 Vo Nguyen Giap','p2@example.com','APPROVED')",
      [prof1, owner1, prof2, owner2],
    );
  });

  const call = (
    path: string,
    method = 'GET',
    body?: unknown,
    options: { token?: string | null; headers?: Record<string, string> } = {},
  ) => {
    const token = options.token === undefined ? owner1Token : options.token;
    return fetch(`${base}/api${path}`, {
      method,
      headers: {
        Origin: 'http://127.0.0.1:5173',
        ...(token ? { Cookie: `vivu.sid=${token}` } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        'X-Vivu-Request': '1',
        ...options.headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  };

  it('US023-AC01 & AC02 & US024-AC05: enforces 401 anonymous, creates drafts without photos, and returns 404 to other Providers with zero mutation', async () => {
    // Anonymous requests must be rejected with 401 before any read or write
    expect((await call('/providers/services', 'GET', undefined, { token: null })).status).toBe(401);
    expect(
      (
        await call(
          '/providers/services',
          'POST',
          {
            name: 'Anon Place',
            kind: 'RESTAURANT',
            region: 'Quang Nam',
            address: '1 Tran Phu',
            description: 'Unauthorized',
          },
          { token: null },
        )
      ).status,
    ).toBe(401);
    expect(
      (await fixture.pool.query('select count(*)::int as c from service_listings')).rows[0].c,
    ).toBe(0);

    // User without a Provider profile gets empty list and 404 on create
    const guestList = await call('/providers/services', 'GET', undefined, { token: guestToken });
    expect(guestList.status).toBe(200);
    expect((await guestList.json()).total).toBe(0);
    expect(
      (
        await call(
          '/providers/services',
          'POST',
          {
            name: 'No Profile Cafe',
            kind: 'RESTAURANT',
            region: 'Da Nang',
            address: '1 Le Loi',
            description: 'Needs profile',
          },
          { token: guestToken },
        )
      ).status,
    ).toBe(404);

    const restRes = await call('/providers/services', 'POST', {
      name: 'Bep Nha Hoi An',
      kind: 'RESTAURANT',
      region: 'Quang Nam',
      address: '45 Tran Phu',
      description: 'Regional Vietnamese noodles',
      websiteUrl: 'https://bepnha.example.com',
      menuItems: [],
    });
    expect(restRes.status).toBe(201);
    const rest = await restRes.json();
    expect(rest).toMatchObject({
      providerProfileId: prof1,
      status: 'DRAFT',
      visibility: 'VISIBLE',
      version: 1,
      menuItems: [],
      photoUrls: [],
    });

    // Anonymous access to specific listing endpoints returns 401
    expect(
      (await call(`/providers/services/${rest.id}`, 'GET', undefined, { token: null })).status,
    ).toBe(401);
    expect(
      (
        await call(`/providers/services/${rest.id}/place-candidates`, 'GET', undefined, {
          token: null,
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await call(
          `/providers/services/${rest.id}/place-match`,
          'PATCH',
          { expectedVersion: 1, choice: 'NEW_PLACE' },
          { token: null },
        )
      ).status,
    ).toBe(401);

    const hotelRes = await call('/providers/services', 'POST', {
      name: 'Coastal Inn',
      kind: 'HOTEL',
      region: 'Da Nang',
      address: '10 My An',
      description: 'Boutique stay',
      phone: '+842363888999',
      indicativeNightlyPriceVnd: 850000,
      photoUrls: ['https://cdn.example.com/room.jpg'],
    });
    expect(hotelRes.status).toBe(201);
    expect(await hotelRes.json()).toMatchObject({
      kind: 'HOTEL',
      indicativeNightlyPriceVnd: 850000,
      photoUrls: ['https://cdn.example.com/room.jpg'],
    });

    // Second provider owner gets 404 on ALL private reads and mutations with zero DB mutation
    const list2 = await call('/providers/services', 'GET', undefined, { token: owner2Token });
    expect(list2.status).toBe(200);
    expect((await list2.json()).total).toBe(0);
    expect(
      (await call(`/providers/services/${rest.id}`, 'GET', undefined, { token: owner2Token }))
        .status,
    ).toBe(404);
    expect(
      (
        await call(
          `/providers/services/${rest.id}`,
          'PATCH',
          {
            expectedVersion: 1,
            name: 'Hijack',
            kind: 'RESTAURANT',
            region: 'Da Nang',
            address: 'X',
            description: 'X',
          },
          { token: owner2Token },
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await call(
          `/providers/services/${rest.id}/submission`,
          'POST',
          { expectedVersion: 1 },
          { token: owner2Token },
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await call(
          `/providers/services/${rest.id}/archive`,
          'POST',
          { expectedVersion: 1 },
          { token: owner2Token },
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await call(`/providers/services/${rest.id}/place-candidates`, 'GET', undefined, {
          token: owner2Token,
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await call(
          `/providers/services/${rest.id}/place-match`,
          'PATCH',
          { expectedVersion: 1, choice: 'NEW_PLACE' },
          { token: owner2Token },
        )
      ).status,
    ).toBe(404);

    // Assert zero mutation on owner1's row
    const persisted = (
      await fixture.pool.query(
        'select name, status, version, goong_match_choice from service_listings where id = $1',
        [rest.id],
      )
    ).rows[0];
    expect(persisted).toEqual({
      name: 'Bep Nha Hoi An',
      status: 'DRAFT',
      version: 1,
      goong_match_choice: 'UNDECIDED',
    });
  });

  it('US023-AC06: rejects invalid category, contact, negative/fractional VND, non-HTTPS photos, forged fields, CSRF, and stale versions without mutation', async () => {
    const created = await (
      await call('/providers/services', 'POST', {
        name: 'Valid Place',
        kind: 'RESTAURANT',
        region: 'Da Nang',
        address: '12 Le Loi',
        description: 'Cafe',
      })
    ).json();

    const invalidCases = [
      {
        name: 'Bad Kind',
        kind: 'CLUB',
        region: 'Da Nang',
        address: '12 Le Loi',
        description: 'Cafe',
      },
      {
        name: 'Bad Website',
        kind: 'RESTAURANT',
        region: 'Da Nang',
        address: '12 Le Loi',
        description: 'Cafe',
        websiteUrl: 'javascript:alert(1)',
      },
      {
        name: 'Bad Phone',
        kind: 'RESTAURANT',
        region: 'Da Nang',
        address: '12 Le Loi',
        description: 'Cafe',
        phone: 'not-a-phone',
      },
      {
        name: 'Negative Menu',
        kind: 'RESTAURANT',
        region: 'Da Nang',
        address: '12 Le Loi',
        description: 'Cafe',
        menuItems: [{ name: 'Tea', priceVnd: -1 }],
      },
      {
        name: 'Fractional Menu',
        kind: 'RESTAURANT',
        region: 'Da Nang',
        address: '12 Le Loi',
        description: 'Cafe',
        menuItems: [{ name: 'Tea', priceVnd: 12.5 }],
      },
      {
        name: 'Restaurant Nightly Price',
        kind: 'RESTAURANT',
        region: 'Da Nang',
        address: '12 Le Loi',
        description: 'Cafe',
        indicativeNightlyPriceVnd: 200000,
      },
      {
        name: 'Hotel Negative Nightly Price',
        kind: 'HOTEL',
        region: 'Da Nang',
        address: '12 Le Loi',
        description: 'Hotel',
        indicativeNightlyPriceVnd: -50000,
      },
      {
        name: 'Hotel Fractional Nightly Price',
        kind: 'HOTEL',
        region: 'Da Nang',
        address: '12 Le Loi',
        description: 'Hotel',
        indicativeNightlyPriceVnd: 100000.5,
      },
      {
        name: 'Hotel Mixed Pricing',
        kind: 'HOTEL',
        region: 'Da Nang',
        address: '12 Le Loi',
        description: 'Hotel',
        menuItems: [{ name: 'Breakfast', priceVnd: 50000 }],
      },
      {
        name: 'HTTP Photo',
        kind: 'HOTEL',
        region: 'Da Nang',
        address: '12 Le Loi',
        description: 'Hotel',
        photoUrls: ['http://cdn.example.com/a.jpg'],
      },
      {
        name: 'Self Approve Injection',
        kind: 'HOTEL',
        region: 'Da Nang',
        address: '12 Le Loi',
        description: 'Hotel',
        status: 'APPROVED',
      },
    ];
    for (const payload of invalidCases) {
      const res = await call('/providers/services', 'POST', payload);
      expect(res.status).toBe(400);
    }
    expect(
      (await fixture.pool.query('select count(*)::int as c from service_listings')).rows[0].c,
    ).toBe(1);

    // Stale version rejected (409) across edit, submission, place-match, and archive
    expect(
      (
        await call(`/providers/services/${created.id}`, 'PATCH', {
          expectedVersion: 99,
          name: 'Should Fail',
          kind: 'RESTAURANT',
          region: 'Da Nang',
          address: '12 Le Loi',
          description: 'Cafe',
        })
      ).status,
    ).toBe(409);
    expect(
      (await call(`/providers/services/${created.id}/submission`, 'POST', { expectedVersion: 99 }))
        .status,
    ).toBe(409);
    expect(
      (
        await call(`/providers/services/${created.id}/place-match`, 'PATCH', {
          expectedVersion: 99,
          choice: 'NEW_PLACE',
        })
      ).status,
    ).toBe(409);
    expect(
      (await call(`/providers/services/${created.id}/archive`, 'POST', { expectedVersion: 99 }))
        .status,
    ).toBe(409);

    // Untrusted browser Origin CSRF rejected (403)
    expect(
      (
        await call(
          `/providers/services/${created.id}/submission`,
          'POST',
          { expectedVersion: 1 },
          { headers: { Origin: 'https://evil.example' } },
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await call(
          `/providers/services/${created.id}/place-match`,
          'PATCH',
          { expectedVersion: 1, choice: 'NEW_PLACE' },
          { headers: { Origin: 'https://evil.example' } },
        )
      ).status,
    ).toBe(403);

    // Zero mutation verified on created row
    const afterReject = (
      await fixture.pool.query(
        'select name, status, version, goong_match_choice from service_listings where id = $1',
        [created.id],
      )
    ).rows[0];
    expect(afterReject).toEqual({
      name: 'Valid Place',
      status: 'DRAFT',
      version: 1,
      goong_match_choice: 'UNDECIDED',
    });
  });

  it('US023-AC04, AC09 & US024-AC01..AC06: enforces place-match gate, completeness, idempotent retry, PENDING edit, rejection reason clearing, and audit preservation', async () => {
    const rest = await (
      await call('/providers/services', 'POST', {
        name: 'Noodle House',
        kind: 'RESTAURANT',
        region: 'Hue',
        address: '5 Hung Vuong',
        description: 'Bun bo',
      })
    ).json();

    // UNDECIDED place match cannot submit (US023-AC09)
    const undecidedSubmit = await call(`/providers/services/${rest.id}/submission`, 'POST', {
      expectedVersion: 1,
    });
    expect(undecidedSubmit.status).toBe(400);
    expect((await undecidedSubmit.json()).code).toBe('PLACE_MATCH_REQUIRED');

    // Empty Goong candidates lookup -> owner explicitly saves as NEW_PLACE (version 2)
    mockLookup.mockResolvedValueOnce([]);
    const emptyCand = await call(`/providers/services/${rest.id}/place-candidates`);
    expect(emptyCand.status).toBe(200);
    expect((await emptyCand.json()).candidates).toEqual([]);
    const asNew = await call(`/providers/services/${rest.id}/place-match`, 'PATCH', {
      expectedVersion: 1,
      choice: 'NEW_PLACE',
    });
    expect(asNew.status).toBe(200);
    expect((await asNew.json()).goongMatchChoice).toBe('NEW_PLACE');

    // Still missing contact and menu items -> 400 with zero mutation
    expect(
      (await call(`/providers/services/${rest.id}/submission`, 'POST', { expectedVersion: 2 }))
        .status,
    ).toBe(400);

    // Add valid contact & menu item (version 3)
    const updated = await (
      await call(`/providers/services/${rest.id}`, 'PATCH', {
        expectedVersion: 2,
        name: 'Noodle House',
        kind: 'RESTAURANT',
        region: 'Hue',
        address: '5 Hung Vuong',
        description: 'Bun bo',
        phone: '+842343822111',
        menuItems: [{ name: 'Bun Bo Hue', priceVnd: 45000 }],
      })
    ).json();
    expect(updated.version).toBe(3);

    // Hotel with NEW_PLACE but missing nightly price cannot submit
    const hotel = await (
      await call('/providers/services', 'POST', {
        name: 'River Stay',
        kind: 'HOTEL',
        region: 'Hue',
        address: '8 Le Loi',
        description: 'Stay',
        phone: '+842343822112',
      })
    ).json();
    await call(`/providers/services/${hotel.id}/place-match`, 'PATCH', {
      expectedVersion: 1,
      choice: 'NEW_PLACE',
    });
    expect(
      (await call(`/providers/services/${hotel.id}/submission`, 'POST', { expectedVersion: 2 }))
        .status,
    ).toBe(400);

    // Submit restaurant (v3 -> PENDING v4); retries with v3 AND v4 are idempotent, v2 is 409
    const submitted = await (
      await call(`/providers/services/${rest.id}/submission`, 'POST', { expectedVersion: 3 })
    ).json();
    expect(submitted).toMatchObject({ status: 'PENDING', version: 4 });
    const retryPrevVersion = await call(`/providers/services/${rest.id}/submission`, 'POST', {
      expectedVersion: 3,
    });
    expect(retryPrevVersion.status).toBe(200);
    expect((await retryPrevVersion.json()).version).toBe(4);
    const retryCurrentVersion = await call(`/providers/services/${rest.id}/submission`, 'POST', {
      expectedVersion: 4,
    });
    expect(retryCurrentVersion.status).toBe(200);
    expect((await retryCurrentVersion.json()).version).toBe(4);
    expect(
      (await call(`/providers/services/${rest.id}/submission`, 'POST', { expectedVersion: 2 }))
        .status,
    ).toBe(409);

    // PENDING listing is never published prematurely to discovery
    expect((await call('/v1/discovery/records')).status).toBe(200);
    expect((await (await call('/v1/discovery/records')).json()).total).toBe(0);

    // US023-AC04: editing a PENDING listing increments version and returns it to DRAFT
    const editedPending = await (
      await call(`/providers/services/${rest.id}`, 'PATCH', {
        expectedVersion: 4,
        name: 'Noodle House Updated',
        kind: 'RESTAURANT',
        region: 'Hue',
        address: '5 Hung Vuong',
        description: 'Bun bo refined',
        phone: '+842343822111',
        menuItems: [{ name: 'Bun Bo Hue', priceVnd: 48000 }],
      })
    ).json();
    expect(editedPending).toMatchObject({ status: 'DRAFT', version: 5 });

    // Resubmit (v5 -> PENDING v6) then simulate Admin REJECTED decision with audit row
    const pendingAgain = await (
      await call(`/providers/services/${rest.id}/submission`, 'POST', { expectedVersion: 5 })
    ).json();
    expect(pendingAgain).toMatchObject({ status: 'PENDING', version: 6 });

    await fixture.pool.query(
      `insert into decision_audit(actor_user_id, target_type, target_id, target_version, action, reason, previous_state, resulting_state)
       values ($1, 'LISTING', $2, 6, 'REJECT', 'Upload clearer address landmark', 'PENDING', 'REJECTED')`,
      [admin, rest.id],
    );
    await fixture.pool.query(
      "update service_listings set status = 'REJECTED', version = 7, last_decision_reason = 'Upload clearer address landmark' where id = $1",
      [rest.id],
    );
    const ownerView = await (await call(`/providers/services/${rest.id}`)).json();
    expect(ownerView.lastDecisionReason).toBe('Upload clearer address landmark');

    // Other provider sees 404 and anonymous sees 401 for rejection reason
    expect(
      (await call(`/providers/services/${rest.id}`, 'GET', undefined, { token: owner2Token }))
        .status,
    ).toBe(404);
    expect(
      (await call(`/providers/services/${rest.id}`, 'GET', undefined, { token: null })).status,
    ).toBe(401);

    // Owner edits rejected listing (changing address resets goongMatchChoice & clears stale reason)
    const fixed = await (
      await call(`/providers/services/${rest.id}`, 'PATCH', {
        expectedVersion: 7,
        name: 'Noodle House Hue',
        kind: 'RESTAURANT',
        region: 'Hue',
        address: '5 Hung Vuong, Phu Hoi',
        description: 'Bun bo updated',
        phone: '+842343822111',
        menuItems: [{ name: 'Bun Bo Hue', priceVnd: 50000 }],
      })
    ).json();
    expect(fixed).toMatchObject({
      status: 'DRAFT',
      version: 8,
      lastDecisionReason: null,
      goongMatchChoice: 'UNDECIDED',
    });

    // Must confirm place match again after address change before resubmitting
    expect(
      (await call(`/providers/services/${rest.id}/submission`, 'POST', { expectedVersion: 8 }))
        .status,
    ).toBe(400);
    await call(`/providers/services/${rest.id}/place-match`, 'PATCH', {
      expectedVersion: 8,
      choice: 'NEW_PLACE',
    });
    const resubmitted = await (
      await call(`/providers/services/${rest.id}/submission`, 'POST', { expectedVersion: 9 })
    ).json();
    expect(resubmitted).toMatchObject({
      status: 'PENDING',
      version: 10,
      lastDecisionReason: null,
    });

    // Prior decision_audit row is preserved and listing remains unpublished
    expect(
      (
        await fixture.pool.query(
          "select count(*)::int as c from decision_audit where target_type = 'LISTING' and target_id = $1",
          [rest.id],
        )
      ).rows[0].c,
    ).toBe(1);
    expect((await (await call('/v1/discovery/records')).json()).total).toBe(0);
  });

  it('US023-AC03..AC05 & AC07..AC09: integrates catalog precedence, Goong archive re-linkability, ownership enforcement, and standalone withdrawal', async () => {
    const goongRecordId = randomUUID();
    await fixture.pool.query(
      `insert into discovery_records
        (id, provider_id, name, kind, region, address, lat, lng, categories, indicative_price, website_url, phone, source_url, fetched_at, search_text, eligible)
       values
        ($1, 'curated:goong-place-1', 'Original Goong Bistro', 'RESTAURANT', 'Da Nang', '10 Bach Dang', 16.06, 108.22, array['RESTAURANT'], 90000, 'https://goong-bistro.example.com', '+842363000111', 'https://catalog.example.com/1', now(), 'original goong bistro da nang 10 bach dang', true)`,
      [goongRecordId],
    );

    const created = await (
      await call('/providers/services', 'POST', {
        name: 'Provider Updated Bistro',
        kind: 'RESTAURANT',
        region: 'Da Nang',
        address: '10 Bach Dang Street',
        description: 'Confirmed provider version',
        websiteUrl: 'https://provider-bistro.example.com',
        menuItems: [{ name: 'Cao Lau', priceVnd: 55000 }],
        photoUrls: ['https://cdn.example.com/bistro.jpg'],
      })
    ).json();
    expect(created.goongMatchChoice).toBe('UNDECIDED');
    expect(created.linkedGoongPlaceId).toBeNull();

    mockLookup.mockRejectedValueOnce(new Error('goong timeout'));
    expect((await call(`/providers/services/${created.id}/place-candidates`)).status).toBe(503);

    mockLookup.mockResolvedValueOnce([
      {
        placeId: 'goong-place-1',
        name: 'Original Goong Bistro',
        address: '10 Bach Dang',
        lat: 16.06,
        lng: 108.22,
      },
    ]);
    const candRes = await call(`/providers/services/${created.id}/place-candidates`);
    expect(candRes.status).toBe(200);
    expect((await candRes.json()).candidates[0].placeId).toBe('goong-place-1');

    const matched = await (
      await call(`/providers/services/${created.id}/place-match`, 'PATCH', {
        expectedVersion: 1,
        choice: 'LINK_GOONG',
        goongPlaceId: 'goong-place-1',
      })
    ).json();
    expect(matched.goongMatchChoice).toBe('LINK_GOONG');
    expect(matched.linkedGoongPlaceId).toBe('goong-place-1');

    // Simulate Admin approving & linking this listing to goongRecordId
    await fixture.pool.query(
      "update service_listings set status = 'APPROVED', discovery_record_id = $1, version = 3 where id = $2",
      [goongRecordId, created.id],
    );

    // Catalog detail and US019 NL search prefer Provider fields + provenance while falling back to Goong phone
    const detail = await (await call(`/v1/discovery/${goongRecordId}`)).json();
    expect(detail).toMatchObject({
      id: goongRecordId,
      name: 'Provider Updated Bistro',
      address: '10 Bach Dang Street',
      websiteUrl: 'https://provider-bistro.example.com/',
      phone: '+842363000111',
      indicativePrice: '55000',
      menuItems: [{ name: 'Cao Lau', priceVnd: 55000 }],
      photoUrls: ['https://cdn.example.com/bistro.jpg'],
    });
    expect(
      detail.evidence.some((e: { sourceId: string }) => e.sourceId === `provider:${created.id}`),
    ).toBe(true);
    const searchItems = await catalog.listEligibleForSearch();
    const matchedSearch = searchItems.find((x) => x.id === goongRecordId);
    expect(matchedSearch?.name).toBe('Provider Updated Bistro');
    expect(matchedSearch?.evidence.some((e) => e.sourceId === `provider:${created.id}`)).toBe(true);

    // Archiving an APPROVED Goong-linked listing detaches discoveryRecordId, preserves Goong base record, and allows a replacement listing to link the same Goong record
    const archivedGoong = await (
      await call(`/providers/services/${created.id}/archive`, 'POST', { expectedVersion: 3 })
    ).json();
    expect(archivedGoong).toMatchObject({ status: 'ARCHIVED', discoveryRecordId: null });
    const restoredGoong = await (await call(`/v1/discovery/${goongRecordId}`)).json();
    expect(restoredGoong).toMatchObject({
      id: goongRecordId,
      name: 'Original Goong Bistro',
      indicativePrice: '90000',
    });

    // Replacement listing can link to goongRecordId cleanly under the partial unique index
    const replacement = await (
      await call('/providers/services', 'POST', {
        name: 'Reopened Bistro',
        kind: 'RESTAURANT',
        region: 'Da Nang',
        address: '10 Bach Dang',
        description: 'Reopened',
        websiteUrl: 'https://reopened.example.com',
        menuItems: [{ name: 'Mi Quang', priceVnd: 60000 }],
      })
    ).json();
    await fixture.pool.query(
      "update service_listings set status = 'APPROVED', discovery_record_id = $1, version = 2 where id = $2",
      [goongRecordId, replacement.id],
    );
    expect((await (await call(`/v1/discovery/${goongRecordId}`)).json()).name).toBe(
      'Reopened Bistro',
    );

    // Changing address resets match decision, detaches linked Goong discovery_record_id, increments version, and restores Goong base
    const edited = await (
      await call(`/providers/services/${replacement.id}`, 'PATCH', {
        expectedVersion: 2,
        name: 'Moved Bistro',
        kind: 'RESTAURANT',
        region: 'Da Nang',
        address: '99 New Address',
        description: 'Moved',
        menuItems: [{ name: 'Mi Quang', priceVnd: 60000 }],
      })
    ).json();
    expect(edited).toMatchObject({
      status: 'DRAFT',
      version: 3,
      goongMatchChoice: 'UNDECIDED',
      linkedGoongPlaceId: null,
      discoveryRecordId: null,
    });
    expect((await (await call(`/v1/discovery/${goongRecordId}`)).json()).name).toBe(
      'Original Goong Bistro',
    );

    // Standalone provider:<solo.id> record withdrawal on archive + mismatched provider:* ownership check
    const solo = await (
      await call('/providers/services', 'POST', {
        name: 'Solo Provider Hotel',
        kind: 'HOTEL',
        region: 'Da Nang',
        address: '77 Sea Rd',
        description: 'Independent listing',
        phone: '+842363777888',
        indicativeNightlyPriceVnd: 900000,
      })
    ).json();
    const providerCatalogId = randomUUID();
    await fixture.pool.query(
      `insert into discovery_records
        (id, provider_id, name, kind, region, address, lat, lng, categories, indicative_price, source_url, fetched_at, search_text, eligible)
       values
        ($1, $2, 'Solo Provider Hotel', 'HOTEL', 'Da Nang', '77 Sea Rd', 16.05, 108.24, array['HOTEL'], 900000, 'https://solo.example.com', now(), 'solo provider hotel', true)`,
      [providerCatalogId, `provider:${solo.id}`],
    );
    await fixture.pool.query(
      "update service_listings set status = 'APPROVED', discovery_record_id = $1, version = 2 where id = $2",
      [providerCatalogId, solo.id],
    );
    expect((await call(`/v1/discovery/${providerCatalogId}`)).status).toBe(200);

    // Mismatched provider:<wrongId> is rejected as 404 by RESOLVED_CATALOG_CTE
    const mismatchedCatalogId = randomUUID();
    const otherListing = await (
      await call('/providers/services', 'POST', {
        name: 'Mismatched Hotel',
        kind: 'HOTEL',
        region: 'Da Nang',
        address: '78 Sea Rd',
        description: 'Mismatch test',
        phone: '+842363777889',
        indicativeNightlyPriceVnd: 950000,
      })
    ).json();
    await fixture.pool.query(
      `insert into discovery_records
        (id, provider_id, name, kind, region, address, lat, lng, categories, indicative_price, source_url, fetched_at, search_text, eligible)
       values
        ($1, $2, 'Mismatched Hotel', 'HOTEL', 'Da Nang', '78 Sea Rd', 16.05, 108.24, array['HOTEL'], 950000, 'https://mismatch.example.com', now(), 'mismatched hotel', true)`,
      [mismatchedCatalogId, `provider:${created.id}`],
    );
    await fixture.pool.query(
      "update service_listings set status = 'APPROVED', discovery_record_id = $1, version = 2 where id = $2",
      [mismatchedCatalogId, otherListing.id],
    );
    expect((await call(`/v1/discovery/${mismatchedCatalogId}`)).status).toBe(404);

    // Owner archives solo listing -> returns ARCHIVED, removes public eligibility, keeps historical row
    const archived = await call(`/providers/services/${solo.id}/archive`, 'POST', {
      expectedVersion: 2,
    });
    expect(archived.status).toBe(200);
    expect((await archived.json()).status).toBe('ARCHIVED');
    expect((await call(`/v1/discovery/${providerCatalogId}`)).status).toBe(404);
    expect(
      (
        await fixture.pool.query('select eligible from discovery_records where id = $1', [
          providerCatalogId,
        ])
      ).rows[0].eligible,
    ).toBe(false);
  });
});
