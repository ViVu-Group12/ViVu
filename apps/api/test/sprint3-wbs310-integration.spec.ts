import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, expect, it } from '@jest/globals';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { PoolClient } from 'pg';
import sharp from 'sharp';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.js';
import { Database } from '../src/database.js';
import { migrate } from '../src/migrations.js';
import { ModerationPersistence } from '../src/moderation/moderation.persistence.js';
import {
  REVIEW_SUMMARY_MODEL,
  type ReviewSummaryModel,
} from '../src/review-summary/review-summary.service.js';
import { databaseDescribe, isolatedDatabase } from './db-helper.js';

databaseDescribe('Sprint 3 WBS 3.10 integrated cross-feature acceptance', () => {
  let fixture: Awaited<ReturnType<typeof isolatedDatabase>>;
  let app: INestApplication;
  let origin: string;
  let evidenceDir: string;
  let failNextAudit = false;
  let summaryGenerateCalls = 0;
  const originalOrigin = process.env.APP_ORIGIN;
  const originalSecret = process.env.AUTH_SECRET;
  const originalEvidenceDir = process.env.REVIEW_EVIDENCE_DIR;

  const digest = (token: string) => createHash('sha256').update(token).digest('hex');

  async function createSessionUser(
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
      email: email.toLowerCase(),
      cookie: `vivu.sid=${token}`,
    };
  }

  function requestJson(
    path: string,
    options: {
      method?: string;
      cookie?: string;
      body?: unknown;
      headers?: Record<string, string>;
      includeCsrf?: boolean;
    } = {},
  ) {
    const method = options.method ?? 'GET';
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.cookie) headers.Cookie = options.cookie;
    if (method !== 'GET') {
      if (options.body !== undefined) headers['Content-Type'] = 'application/json';
      if (options.includeCsrf !== false) {
        headers.Origin = origin;
        headers['X-Vivu-Request'] = '1';
      }
    }
    return fetch(`${origin}${path}`, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  }

  async function uploadEvidence(
    recordId: string,
    cookie: string,
    kind: 'PHOTO' | 'RECEIPT',
    buffer: Buffer,
    filename: string,
    mimeType: string,
  ) {
    const form = new FormData();
    form.append('kind', kind);
    form.append('file', new Blob([new Uint8Array(buffer)], { type: mimeType }), filename);
    return fetch(`${origin}/api/discovery/${recordId}/review-evidence`, {
      method: 'POST',
      headers: {
        Cookie: cookie,
        Origin: origin,
        'X-Vivu-Request': '1',
      },
      body: form,
    });
  }

  beforeAll(async () => {
    process.env.AUTH_SECRET = 'wbs-3-10-integrated-acceptance-secret-32-plus-bytes';
    evidenceDir = mkdtempSync(join(tmpdir(), 'vivu-wbs310-evidence-'));
    process.env.REVIEW_EVIDENCE_DIR = evidenceDir;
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

    const deterministicSummaryModel: ReviewSummaryModel = {
      async generate(reviews) {
        summaryGenerateCalls += 1;
        const first = reviews[0];
        return {
          overview: first
            ? [
                {
                  text: first.content,
                  aspect: 'FOOD',
                  polarity: 'POSITIVE',
                  evidence: [{ reviewId: first.id, quote: first.content }],
                },
              ]
            : [],
          pros: reviews.map((review) => ({
            text: review.content,
            aspect: 'FOOD',
            polarity: 'POSITIVE',
            evidence: [{ reviewId: review.id, quote: review.content }],
          })),
          cons: [],
          notableDetails: [],
        };
      },
      async supports(claims) {
        return claims.map(() => true);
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
      .overrideProvider(REVIEW_SUMMARY_MODEL)
      .useValue(deterministicSummaryModel)
      .compile();

    app = moduleRef.createNestApplication();
    const port = 39000 + Math.floor(Math.random() * 4000);
    origin = `http://127.0.0.1:${port}`;
    process.env.APP_ORIGIN = origin;
    configureApp(app);
    await app.listen(port, '127.0.0.1');
  });

  afterAll(async () => {
    if (app) await app.close();
    if (fixture) await fixture.close();
    if (evidenceDir) rmSync(evidenceDir, { recursive: true, force: true });
    if (originalOrigin === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = originalOrigin;
    if (originalSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = originalSecret;
    if (originalEvidenceDir === undefined) delete process.env.REVIEW_EVIDENCE_DIR;
    else process.env.REVIEW_EVIDENCE_DIR = originalEvidenceDir;
  });

  beforeEach(async () => {
    failNextAudit = false;
    summaryGenerateCalls = 0;
    await fixture.pool.query(
      'truncate users, trips, discovery_records, decision_audit, auth_rate_limits cascade',
    );
  });

  it('enforces trip membership, activity overlap regression, VND reconciliation, stale budget versions, and member deactivation (US005-US006, US013-US016)', async () => {
    const owner = await createSessionUser('owner@wbs310.vn');
    const editor = await createSessionUser('editor@wbs310.vn');
    const viewer = await createSessionUser('viewer@wbs310.vn');
    const outsider = await createSessionUser('outsider@wbs310.vn');

    // 1. Owner creates a Trip.
    const createTrip = await requestJson('/api/trips', {
      method: 'POST',
      cookie: owner.cookie,
      body: {
        title: 'Hue Integrated Test',
        destination: 'Huế',
        startDate: '2027-03-01',
        endDate: '2027-03-03',
        timezone: 'Asia/Ho_Chi_Minh',
      },
    });
    expect(createTrip.status).toBe(201);
    const trip = (await createTrip.json()) as { id: string; version: number };

    // 2. Owner invites Editor and Viewer; both accept email-bound 6-char codes.
    const inviteEditor = await requestJson(`/api/v1/trips/${trip.id}/invitations`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { email: editor.email, role: 'EDITOR' },
    });
    expect(inviteEditor.status).toBe(201);
    const editorCode = ((await inviteEditor.json()) as { code: string }).code;

    const inviteViewer = await requestJson(`/api/v1/trips/${trip.id}/invitations`, {
      method: 'POST',
      cookie: owner.cookie,
      body: { email: viewer.email, role: 'VIEWER' },
    });
    expect(inviteViewer.status).toBe(201);
    const viewerCode = ((await inviteViewer.json()) as { code: string }).code;

    // Outsider cannot steal Viewer's email-bound invitation.
    expect(
      (
        await requestJson('/api/v1/invitations/accept', {
          method: 'POST',
          cookie: outsider.cookie,
          body: { code: viewerCode },
        })
      ).status,
    ).toBe(404);

    expect(
      (
        await requestJson('/api/v1/invitations/accept', {
          method: 'POST',
          cookie: editor.cookie,
          body: { code: editorCode },
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await requestJson('/api/v1/invitations/accept', {
          method: 'POST',
          cookie: viewer.cookie,
          body: { code: viewerCode },
        })
      ).status,
    ).toBe(200);

    // 3. Traveler US005-US006 regression: Editor adds Day 1 activity and confirms overlap; Viewer gets 403; Outsider gets 404.
    const itineraryRes = await requestJson(`/api/trips/${trip.id}/itinerary`, {
      cookie: editor.cookie,
    });
    expect(itineraryRes.status).toBe(200);
    const itinerary = (await itineraryRes.json()) as {
      days: Array<{ id: string; itineraryVersion: number }>;
    };
    const day1 = itinerary.days[0];

    const firstAct = await requestJson(`/api/trips/${trip.id}/days/${day1.id}/activities`, {
      method: 'POST',
      cookie: editor.cookie,
      body: {
        title: 'Imperial City Walk',
        startAt: '2027-03-01T09:00:00+07:00',
        endAt: '2027-03-01T10:30:00+07:00',
        expectedVersion: day1.itineraryVersion,
      },
    });
    expect(firstAct.status).toBe(201);
    const vAfterFirst = day1.itineraryVersion + 1;

    // Overlapping activity requires explicit confirmation (409 -> confirmOverlap: true -> 201).
    const overlapConflict = await requestJson(`/api/trips/${trip.id}/days/${day1.id}/activities`, {
      method: 'POST',
      cookie: editor.cookie,
      body: {
        title: 'Coffee Break',
        startAt: '2027-03-01T10:00:00+07:00',
        endAt: '2027-03-01T11:00:00+07:00',
        expectedVersion: vAfterFirst,
      },
    });
    expect(overlapConflict.status).toBe(409);

    const overlapConfirmed = await requestJson(`/api/trips/${trip.id}/days/${day1.id}/activities`, {
      method: 'POST',
      cookie: editor.cookie,
      body: {
        title: 'Coffee Break',
        startAt: '2027-03-01T10:00:00+07:00',
        endAt: '2027-03-01T11:00:00+07:00',
        expectedVersion: vAfterFirst,
        confirmOverlap: true,
      },
    });
    expect(overlapConfirmed.status).toBe(201);

    // Viewer blocked on activity write (403); Outsider blocked on read (404).
    expect(
      (
        await requestJson(`/api/trips/${trip.id}/days/${day1.id}/activities`, {
          method: 'POST',
          cookie: viewer.cookie,
          body: {
            title: 'Viewer Attempt',
            startAt: '2027-03-01T13:00:00+07:00',
            endAt: '2027-03-01T14:00:00+07:00',
            expectedVersion: vAfterFirst + 1,
          },
        })
      ).status,
    ).toBe(403);
    expect(
      (await requestJson(`/api/trips/${trip.id}/itinerary`, { cookie: outsider.cookie })).status,
    ).toBe(404);

    // 4. Budget & VND reconciliation (US015-US016): Owner-only writes, stale version 409, exact 100,000 / 3 split.
    const membersRes = await requestJson(`/api/v1/trips/${trip.id}/members`, {
      cookie: owner.cookie,
    });
    const membersBody = (await membersRes.json()) as {
      items: Array<{ id: string; userId: string; role: string }>;
    };
    const ownerMember = membersBody.items.find((m) => m.userId === owner.id)!;
    const editorMember = membersBody.items.find((m) => m.userId === editor.id)!;
    const viewerMember = membersBody.items.find((m) => m.userId === viewer.id)!;

    // Editor & Viewer denied financial writes (403); Outsider gets 404.
    expect(
      (
        await requestJson(`/api/v1/trips/${trip.id}/budget`, {
          method: 'PATCH',
          cookie: editor.cookie,
          body: { budget: '500000', expectedVersion: trip.version },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await requestJson(`/api/v1/trips/${trip.id}/budget`, {
          method: 'PATCH',
          cookie: outsider.cookie,
          body: { budget: '500000', expectedVersion: trip.version },
        })
      ).status,
    ).toBe(404);

    // Stale version fails with 409; current version succeeds.
    expect(
      (
        await requestJson(`/api/v1/trips/${trip.id}/budget`, {
          method: 'PATCH',
          cookie: owner.cookie,
          body: { budget: '500000', expectedVersion: trip.version + 10 },
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await requestJson(`/api/v1/trips/${trip.id}/budget`, {
          method: 'PATCH',
          cookie: owner.cookie,
          body: { budget: '500000', expectedVersion: trip.version },
        })
      ).status,
    ).toBe(200);

    const participantIds = [ownerMember.id, editorMember.id, viewerMember.id];
    const expenseRes = await requestJson(`/api/v1/trips/${trip.id}/expenses`, {
      method: 'POST',
      cookie: owner.cookie,
      body: {
        description: 'Bun Bo Hue dinner',
        amount: '100000',
        payerMemberId: ownerMember.id,
        participantMemberIds: participantIds,
        incurredOn: '2027-03-01',
      },
    });
    expect(expenseRes.status).toBe(201);
    const expense = (await expenseRes.json()) as {
      shares: Array<{ memberId: string; amount: string }>;
    };
    const sortedIds = [...participantIds].sort();
    expect(expense.shares.map((s) => [s.memberId, s.amount])).toEqual([
      [sortedIds[0], '33334'],
      [sortedIds[1], '33333'],
      [sortedIds[2], '33333'],
    ]);

    // 5. Deactivating Viewer revokes private access immediately while preserving historical VND balances; sole Owner protected (409).
    expect(
      (
        await requestJson(`/api/v1/trips/${trip.id}/members/${ownerMember.id}`, {
          method: 'DELETE',
          cookie: owner.cookie,
        })
      ).status,
    ).toBe(409);

    expect(
      (
        await requestJson(`/api/v1/trips/${trip.id}/members/${viewerMember.id}`, {
          method: 'DELETE',
          cookie: owner.cookie,
        })
      ).status,
    ).toBe(204);

    expect(
      (await requestJson(`/api/v1/trips/${trip.id}/balances`, { cookie: viewer.cookie })).status,
    ).toBe(404);
    expect(
      (await requestJson(`/api/trips/${trip.id}/itinerary`, { cookie: viewer.cookie })).status,
    ).toBe(404);

    const balancesRes = await requestJson(`/api/v1/trips/${trip.id}/balances`, {
      cookie: owner.cookie,
    });
    expect(balancesRes.status).toBe(200);
    const balances = (await balancesRes.json()) as {
      groupNet: string;
      items: Array<{ memberId: string; allocated: string; paid: string; balance: string }>;
    };
    expect(balances.groupNet).toBe('0');
    const historicalViewer = balances.items.find((item) => item.memberId === viewerMember.id);
    expect(historicalViewer).toBeDefined();
    expect(BigInt(historicalViewer!.allocated)).toBeGreaterThan(0n);
    expect(
      (await fixture.pool.query('select active from trip_members where id = $1', [viewerMember.id]))
        .rows[0].active,
    ).toBe(false);
  });

  it('enforces Provider ownership, Admin-only approval/rollback, public/private review separation, and moderation rating/summary invalidation (US009, US017-US018, US021-US027)', async () => {
    const providerA = await createSessionUser('provider-a@wbs310.vn', 'TRAVELER');
    const providerB = await createSessionUser('provider-b@wbs310.vn', 'TRAVELER');
    const reviewer = await createSessionUser('reviewer@wbs310.vn', 'TRAVELER');
    const admin = await createSessionUser('admin@wbs310.vn', 'ADMIN');

    // 1. Provider A creates and submits profile; Provider B cannot read/edit it (404).
    const profileRes = await requestJson('/api/providers/profile', {
      method: 'POST',
      cookie: providerA.cookie,
      body: {
        businessName: 'Saigon Culinary House',
        address: '45 Le Loi, District 1, Ho Chi Minh City',
        contactEmail: 'hello@saigonculinary.vn',
        photoUrls: ['https://cdn.saigonculinary.vn/front.jpg'],
      },
    });
    expect(profileRes.status).toBe(201);
    const profile = (await profileRes.json()) as { id: string; version: number };
    expect((await requestJson('/api/providers/profile', { cookie: providerB.cookie })).status).toBe(
      404,
    );

    const submitProfile = await requestJson('/api/providers/profile/submission', {
      method: 'POST',
      cookie: providerA.cookie,
      body: { expectedVersion: profile.version },
    });
    expect(submitProfile.status).toBe(200);
    const pendingProfile = (await submitProfile.json()) as { id: string; version: number };

    // 2. Provider A creates a restaurant listing, confirms NEW_PLACE, and submits it.
    const listingRes = await requestJson('/api/providers/services', {
      method: 'POST',
      cookie: providerA.cookie,
      body: {
        name: 'Saigon Pho Kitchen',
        kind: 'RESTAURANT',
        region: 'Ho Chi Minh City',
        address: '45 Le Loi, District 1, Ho Chi Minh City',
        description: 'Slow-simmered southern beef noodle soup.',
        websiteUrl: 'https://saigonculinary.vn',
        phone: '+842812345678',
        menuItems: [{ name: 'Pho Dac Biet', priceVnd: 85000 }],
        photoUrls: ['https://cdn.saigonculinary.vn/pho.jpg'],
      },
    });
    expect(listingRes.status).toBe(201);
    const listingDraft = (await listingRes.json()) as { id: string; version: number };

    // Provider B gets 404 on Provider A's listing.
    expect(
      (
        await requestJson(`/api/providers/services/${listingDraft.id}`, {
          cookie: providerB.cookie,
        })
      ).status,
    ).toBe(404);

    const matchRes = await requestJson(`/api/providers/services/${listingDraft.id}/place-match`, {
      method: 'PATCH',
      cookie: providerA.cookie,
      body: { choice: 'NEW_PLACE', expectedVersion: listingDraft.version },
    });
    expect(matchRes.status).toBe(200);
    const matchedListing = ((await matchRes.json()) as { listing: { id: string; version: number } })
      .listing;

    const submitListing = await requestJson(
      `/api/providers/services/${listingDraft.id}/submission`,
      {
        method: 'POST',
        cookie: providerA.cookie,
        body: { expectedVersion: matchedListing.version },
      },
    );
    expect(submitListing.status).toBe(200);
    const pendingListing = (await submitListing.json()) as { id: string; version: number };

    // 3. Non-Admin denied (403); approving listing before parent profile fails (409); audit failure rolls back cleanly.
    expect(
      (
        await requestJson(`/api/admin/providers/${pendingProfile.id}/decisions`, {
          method: 'POST',
          cookie: providerA.cookie,
          body: { action: 'APPROVE', expectedVersion: pendingProfile.version },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await requestJson(`/api/admin/services/${pendingListing.id}/decisions`, {
          method: 'POST',
          cookie: admin.cookie,
          body: { action: 'APPROVE', expectedVersion: pendingListing.version },
        })
      ).status,
    ).toBe(409);

    // Inject audit failure during profile approval -> must roll back both profile status and user role.
    failNextAudit = true;
    const rollbackRes = await requestJson(`/api/admin/providers/${pendingProfile.id}/decisions`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { action: 'APPROVE', expectedVersion: pendingProfile.version },
    });
    expect(rollbackRes.status).toBe(500);
    expect(
      (await fixture.pool.query('select role from users where id = $1', [providerA.id])).rows[0]
        .role,
    ).toBe('TRAVELER');
    expect(
      (
        await fixture.pool.query('select status from provider_profiles where id = $1', [
          pendingProfile.id,
        ])
      ).rows[0].status,
    ).toBe('PENDING');

    // Admin approves profile atomically -> TRAVELER promoted to PROVIDER, stale version fails (409).
    const approveProfile = await requestJson(
      `/api/admin/providers/${pendingProfile.id}/decisions`,
      {
        method: 'POST',
        cookie: admin.cookie,
        body: { action: 'APPROVE', expectedVersion: pendingProfile.version },
      },
    );
    expect(approveProfile.status).toBe(200);
    const meRes = await requestJson('/api/v1/me', { cookie: providerA.cookie });
    expect(meRes.status).toBe(200);
    expect(((await meRes.json()) as { role: string }).role).toBe('PROVIDER');
    expect(
      (
        await requestJson(`/api/admin/providers/${pendingProfile.id}/decisions`, {
          method: 'POST',
          cookie: admin.cookie,
          body: { action: 'APPROVE', expectedVersion: pendingProfile.version },
        })
      ).status,
    ).toBe(409);

    // Pending listing is still private until Admin explicitly approves it.
    const catalogBefore = await requestJson('/api/v1/discovery/records?q=Saigon%20Pho', {
      cookie: reviewer.cookie,
    });
    expect(((await catalogBefore.json()) as { total: number }).total).toBe(0);

    const approveListing = await requestJson(`/api/admin/services/${pendingListing.id}/decisions`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { action: 'APPROVE', expectedVersion: pendingListing.version },
    });
    expect(approveListing.status).toBe(200);

    const catalogAfter = await requestJson('/api/v1/discovery/records?q=Saigon%20Pho', {
      cookie: reviewer.cookie,
    });
    const catalogBody = (await catalogAfter.json()) as {
      total: number;
      items: Array<{ id: string; name: string }>;
    };
    expect(catalogBody.total).toBe(1);
    const recordId = catalogBody.items[0].id;

    // 4. Reviews + public/private evidence separation + grounded summary + Admin hide/restore invalidation.
    const review1Res = await requestJson(`/api/discovery/${recordId}/reviews`, {
      method: 'POST',
      cookie: reviewer.cookie,
      headers: { 'Idempotency-Key': 'wbs310-review-1' },
      body: { rating: 4, content: 'Rich broth and clean dining room.' },
    });
    expect(review1Res.status).toBe(201);

    const validPng = await sharp({
      create: { width: 16, height: 16, channels: 3, background: { r: 20, g: 120, b: 80 } },
    })
      .png()
      .toBuffer();
    const validPdf = Buffer.from(
      [
        '%PDF-1.4',
        '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
        '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
        '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >> endobj',
        'xref',
        '0 4',
        '0000000000 65535 f ',
        '0000000009 00000 n ',
        '0000000058 00000 n ',
        '0000000115 00000 n ',
        'trailer << /Size 4 /Root 1 0 R >>',
        'startxref',
        '188',
        '%%EOF',
      ].join('\n'),
      'ascii',
    );

    const photoUpload = await uploadEvidence(
      recordId,
      reviewer.cookie,
      'PHOTO',
      validPng,
      'dish.png',
      'image/png',
    );
    expect(photoUpload.status).toBe(201);
    const photoId = ((await photoUpload.json()) as { evidenceId: string }).evidenceId;

    const receiptUpload = await uploadEvidence(
      recordId,
      reviewer.cookie,
      'RECEIPT',
      validPdf,
      'receipt.pdf',
      'application/pdf',
    );
    expect(receiptUpload.status).toBe(201);
    const receiptId = ((await receiptUpload.json()) as { evidenceId: string }).evidenceId;

    const review2Res = await requestJson(`/api/discovery/${recordId}/reviews`, {
      method: 'POST',
      cookie: reviewer.cookie,
      headers: { 'Idempotency-Key': 'wbs310-review-2' },
      body: {
        rating: 5,
        content: 'Fresh herbs and attentive staff made lunch memorable.',
        evidenceIds: [photoId, receiptId],
        publicEvidenceIds: [photoId],
      },
    });
    expect(review2Res.status).toBe(201);
    const review2 = (await review2Res.json()) as { id?: string; reviewId?: string };
    const review2Id = review2.reviewId ?? review2.id!;

    // Public list shows count 2, mean 4.5, consented photo accessible, receipt strictly private (404 even to Admin).
    const publicReviews1 = (await (
      await requestJson(`/api/discovery/${recordId}/reviews`)
    ).json()) as {
      count: number;
      averageRating: number | null;
      reviews: Array<{ id: string }>;
    };
    expect({ count: publicReviews1.count, averageRating: publicReviews1.averageRating }).toEqual({
      count: 2,
      averageRating: 4.5,
    });
    expect(
      (await requestJson(`/api/discovery/${recordId}/reviews/${review2Id}/attachments/${photoId}`))
        .status,
    ).toBe(200);
    expect(
      (
        await requestJson(`/api/discovery/${recordId}/review-evidence/${receiptId}`, {
          cookie: admin.cookie,
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await requestJson(`/api/discovery/${recordId}/review-evidence/${receiptId}`, {
          cookie: reviewer.cookie,
        })
      ).status,
    ).toBe(200);

    // Summary generated once, then cached on second read.
    const summary1Res = await requestJson(`/api/v1/discovery/${recordId}/review-summary`, {
      cookie: reviewer.cookie,
    });
    expect(summary1Res.status).toBe(200);
    expect(summaryGenerateCalls).toBe(1);
    expect(
      (
        await requestJson(`/api/v1/discovery/${recordId}/review-summary`, {
          cookie: reviewer.cookie,
        })
      ).status,
    ).toBe(200);
    expect(summaryGenerateCalls).toBe(1);

    // Admin hides 5-star review -> rating drops to count 1 / mean 4, public photo returns 404, summary invalidates and regenerates.
    const hideReview = await requestJson(`/api/admin/reviews/${review2Id}/moderation`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { action: 'HIDE', expectedVersion: 1, reason: 'Off-topic moderation check' },
    });
    expect(hideReview.status).toBe(200);

    const publicReviewsHidden = (await (
      await requestJson(`/api/discovery/${recordId}/reviews`)
    ).json()) as {
      count: number;
      averageRating: number | null;
    };
    expect({
      count: publicReviewsHidden.count,
      averageRating: publicReviewsHidden.averageRating,
    }).toEqual({ count: 1, averageRating: 4 });
    expect(
      (await requestJson(`/api/discovery/${recordId}/reviews/${review2Id}/attachments/${photoId}`))
        .status,
    ).toBe(404);

    const summaryAfterHide = await requestJson(`/api/v1/discovery/${recordId}/review-summary`, {
      cookie: reviewer.cookie,
    });
    expect(summaryAfterHide.status).toBe(200);
    expect(summaryGenerateCalls).toBe(2);

    // Admin restores 5-star review -> rating returns to count 2 / mean 4.5, summary invalidates and regenerates again.
    const restoreReview = await requestJson(`/api/admin/reviews/${review2Id}/moderation`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { action: 'RESTORE', expectedVersion: 2, reason: 'Verified appeal approved' },
    });
    expect(restoreReview.status).toBe(200);

    const publicReviewsRestored = (await (
      await requestJson(`/api/discovery/${recordId}/reviews`)
    ).json()) as {
      count: number;
      averageRating: number | null;
    };
    expect({
      count: publicReviewsRestored.count,
      averageRating: publicReviewsRestored.averageRating,
    }).toEqual({ count: 2, averageRating: 4.5 });

    const summaryAfterRestore = await requestJson(`/api/v1/discovery/${recordId}/review-summary`, {
      cookie: reviewer.cookie,
    });
    expect(summaryAfterRestore.status).toBe(200);
    expect(summaryGenerateCalls).toBe(3);
  });
});
