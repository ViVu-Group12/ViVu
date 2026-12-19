import { afterAll, beforeAll, beforeEach, expect, it, jest } from '@jest/globals';
import { randomUUID } from 'node:crypto';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.js';
import { SessionGuard } from '../src/auth.js';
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
  let principal: string;
  let owner1: string, owner2: string, guest: string;
  let prof1: string, prof2: string;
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
      .overrideGuard(SessionGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest().principal = { id: principal, role: 'PROVIDER' };
          return true;
        },
      })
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
    await fixture.pool.query('truncate users, discovery_records cascade');
    [owner1, owner2, guest] = Array.from({ length: 3 }, () => randomUUID());
    [prof1, prof2] = [randomUUID(), randomUUID()];
    principal = owner1;
    for (const [id, name] of [
      [owner1, 'Owner One'],
      [owner2, 'Owner Two'],
      [guest, 'Guest User'],
    ]) {
      await fixture.pool.query('insert into users(id, email, display_name) values ($1,$2,$3)', [
        id,
        `${id}@example.com`,
        name,
      ]);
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
    headers: Record<string, string> = {},
  ) =>
    fetch(`${base}/api${path}`, {
      method,
      headers: {
        Origin: 'http://127.0.0.1:5173',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        'X-Vivu-Request': '1',
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

  it('US023-AC01 & AC02 & US024-AC05: creates owned restaurant/hotel drafts without requiring photos, and returns 404 to other Providers', async () => {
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

    // Second provider owner gets 404 on private reads and mutations
    principal = owner2;
    expect((await call('/providers/services')).status).toBe(200);
    expect((await (await call('/providers/services')).json()).total).toBe(0);
    expect((await call(`/providers/services/${rest.id}`)).status).toBe(404);
    expect(
      (
        await call(`/providers/services/${rest.id}`, 'PATCH', {
          expectedVersion: 1,
          name: 'Hijack',
          kind: 'RESTAURANT',
          region: 'Da Nang',
          address: 'X',
          description: 'X',
        })
      ).status,
    ).toBe(404);
    expect(
      (await call(`/providers/services/${rest.id}/submission`, 'POST', { expectedVersion: 1 }))
        .status,
    ).toBe(404);
    expect(
      (await call(`/providers/services/${rest.id}/archive`, 'POST', { expectedVersion: 1 })).status,
    ).toBe(404);
  });

  it('US023-AC06: rejects invalid category, contact, negative/fractional VND, non-HTTPS photos, forged fields, CSRF, and stale version', async () => {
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

    // Stale version rejected (409) without modifying row
    const stale = await call(`/providers/services/${created.id}`, 'PATCH', {
      expectedVersion: 99,
      name: 'Should Fail',
      kind: 'RESTAURANT',
      region: 'Da Nang',
      address: '12 Le Loi',
      description: 'Cafe',
    });
    expect(stale.status).toBe(409);

    // Untrusted browser Origin CSRF rejected (403)
    expect(
      (
        await call(
          `/providers/services/${created.id}/submission`,
          'POST',
          { expectedVersion: 1 },
          { Origin: 'https://evil.example', Cookie: 'session=abc' },
        )
      ).status,
    ).toBe(403);
  });

  it('US024-AC01..AC06: validates submission completeness, idempotent PENDING, rejection reason visibility, and resubmission without self-approval', async () => {
    const rest = await (
      await call('/providers/services', 'POST', {
        name: 'Noodle House',
        kind: 'RESTAURANT',
        region: 'Hue',
        address: '5 Hung Vuong',
        description: 'Bun bo',
      })
    ).json();

    // Missing contact and missing menu items cannot submit
    expect(
      (await call(`/providers/services/${rest.id}/submission`, 'POST', { expectedVersion: 1 }))
        .status,
    ).toBe(400);

    // Add valid contact & menu item
    const updated = await (
      await call(`/providers/services/${rest.id}`, 'PATCH', {
        expectedVersion: 1,
        name: 'Noodle House',
        kind: 'RESTAURANT',
        region: 'Hue',
        address: '5 Hung Vuong',
        description: 'Bun bo',
        phone: '+842343822111',
        menuItems: [{ name: 'Bun Bo Hue', priceVnd: 45000 }],
      })
    ).json();
    expect(updated.version).toBe(2);

    // Hotel missing nightly price cannot submit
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
    expect(
      (await call(`/providers/services/${hotel.id}/submission`, 'POST', { expectedVersion: 1 }))
        .status,
    ).toBe(400);

    // Submit restaurant -> PENDING (version 3); repeat on same version is idempotent
    const submitted = await (
      await call(`/providers/services/${rest.id}/submission`, 'POST', { expectedVersion: 2 })
    ).json();
    expect(submitted).toMatchObject({ status: 'PENDING', version: 3 });
    const repeat = await call(`/providers/services/${rest.id}/submission`, 'POST', {
      expectedVersion: 3,
    });
    expect(repeat.status).toBe(200);
    expect((await repeat.json()).version).toBe(3);

    // PENDING listing is never published prematurely to discovery
    expect((await call('/v1/discovery/records')).status).toBe(200);
    expect((await (await call('/v1/discovery/records')).json()).total).toBe(0);

    // Simulate Admin REJECTED decision with reason
    await fixture.pool.query(
      "update service_listings set status = 'REJECTED', version = 4, last_decision_reason = 'Upload clearer address landmark' where id = $1",
      [rest.id],
    );
    const ownerView = await (await call(`/providers/services/${rest.id}`)).json();
    expect(ownerView.lastDecisionReason).toBe('Upload clearer address landmark');

    // Other provider sees 404 for rejection reason
    principal = owner2;
    expect((await call(`/providers/services/${rest.id}`)).status).toBe(404);
    principal = owner1;

    // Owner edits and resubmits corrected version without self-approval
    const fixed = await (
      await call(`/providers/services/${rest.id}`, 'PATCH', {
        expectedVersion: 4,
        name: 'Noodle House Hue',
        kind: 'RESTAURANT',
        region: 'Hue',
        address: '5 Hung Vuong, Phu Hoi',
        description: 'Bun bo updated',
        phone: '+842343822111',
        menuItems: [{ name: 'Bun Bo Hue', priceVnd: 50000 }],
      })
    ).json();
    expect(fixed).toMatchObject({ status: 'DRAFT', version: 5 });
    const resubmitted = await (
      await call(`/providers/services/${rest.id}/submission`, 'POST', { expectedVersion: 5 })
    ).json();
    expect(resubmitted).toMatchObject({ status: 'PENDING', version: 6 });
  });

  it('US023-AC03..AC05 & AC07..AC09: integrates catalog eligibility, Goong match confirmation/precedence, reapproval withdrawal, and archive preservation', async () => {
    const goongRecordId = randomUUID();
    await fixture.pool.query(
      `insert into discovery_records
        (id, provider_id, name, kind, region, address, lat, lng, categories, indicative_price, website_url, phone, source_url, fetched_at, search_text, eligible)
       values
        ($1, 'curated:goong-place-1', 'Original Goong Bistro', 'RESTAURANT', 'Da Nang', '10 Bach Dang', 16.06, 108.22, array['RESTAURANT'], 90000, 'https://goong-bistro.example.com', '+842363000111', 'https://catalog.example.com/1', now(), 'original goong bistro da nang 10 bach dang', true)`,
      [goongRecordId],
    );

    // Owner creates draft, looks up Goong candidates (handles 503 then retry success), confirms LINK_GOONG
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

    // Catalog list, detail, and US019 NL source prefer Provider fields while falling back to Goong phone
    const detail = await (await call(`/v1/discovery/${goongRecordId}`)).json();
    expect(detail).toMatchObject({
      id: goongRecordId,
      name: 'Provider Updated Bistro',
      address: '10 Bach Dang Street',
      websiteUrl: 'https://provider-bistro.example.com/',
      phone: '+842363000111', // Fallback to Goong
      indicativePrice: '55000', // From Provider menu min
      menuItems: [{ name: 'Cao Lau', priceVnd: 55000 }],
      photoUrls: ['https://cdn.example.com/bistro.jpg'],
    });
    expect(
      detail.evidence.some((e: { sourceId: string }) => e.sourceId === `provider:${created.id}`),
    ).toBe(true);
    const searchItems = await catalog.listEligibleForSearch();
    expect(searchItems.find((x) => x.id === goongRecordId)?.name).toBe('Provider Updated Bistro');

    // Changing address resets match decision, detaches linked Goong discovery_record_id, and moves approved listing back to DRAFT -> Goong base restores cleanly
    const edited = await (
      await call(`/providers/services/${created.id}`, 'PATCH', {
        expectedVersion: 3,
        name: 'Provider Moved Bistro',
        kind: 'RESTAURANT',
        region: 'Da Nang',
        address: '99 New Address',
        description: 'Moved',
        menuItems: [{ name: 'Cao Lau', priceVnd: 55000 }],
      })
    ).json();
    expect(edited.status).toBe('DRAFT');
    expect(edited.goongMatchChoice).toBe('UNDECIDED');
    expect(edited.linkedGoongPlaceId).toBeNull();
    expect(edited.discoveryRecordId).toBeNull();
    const afterReset = await (
      await call(`/providers/services/${created.id}/place-candidates`)
    ).json();
    expect(afterReset.currentChoice).toBe('UNDECIDED');
    expect(afterReset.linkedGoongPlaceId).toBeNull();

    // Goong base record reverted to original fields under the SAME stable ID!
    const restoredGoong = await (await call(`/v1/discovery/${goongRecordId}`)).json();
    expect(restoredGoong).toMatchObject({
      id: goongRecordId,
      name: 'Original Goong Bistro',
      indicativePrice: '90000',
    });

    // Also test standalone provider:* record withdrawal on archive (with Trip/Activity intact)
    const providerCatalogId = randomUUID();
    await fixture.pool.query(
      `insert into discovery_records
        (id, provider_id, name, kind, region, address, lat, lng, categories, indicative_price, source_url, fetched_at, search_text, eligible)
       values
        ($1, $2, 'Solo Provider Hotel', 'HOTEL', 'Da Nang', '77 Sea Rd', 16.05, 108.24, array['HOTEL'], 900000, 'https://solo.example.com', now(), 'solo provider hotel', true)`,
      [providerCatalogId, `provider:${created.id}`],
    );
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
    await fixture.pool.query(
      "update service_listings set status = 'APPROVED', discovery_record_id = $1, version = 2 where id = $2",
      [providerCatalogId, solo.id],
    );
    expect((await call(`/v1/discovery/${providerCatalogId}`)).status).toBe(200);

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
