import 'reflect-metadata';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { configureApp } from '../src/app.js';
import { SessionGuard } from '../src/auth.js';
import { SessionService, unauthorized } from '../src/accounts/sessions.js';
import { Database } from '../src/database.js';
import { reviewAttachments, reviews, users } from '../src/db/index.js';
import { migrate } from '../src/migrations.js';
import { DiscoveryRecordCatalog } from '../src/reviews/discovery-records.js';
import {
  MAX_EVIDENCE_BYTES,
  PrivateEvidenceStorage,
  detectAndValidateEvidenceFile,
} from '../src/reviews/evidence-storage.js';
import { ReviewsController } from '../src/reviews/reviews.controller.js';
import { ReviewsService } from '../src/reviews/reviews.service.js';
import { databaseDescribe, isolatedDatabase } from './db-helper.js';

const VALID_JPEG = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]),
  Buffer.from([0xff, 0xd9]),
]);

const VALID_PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from([0x00, 0x00, 0x00, 0x0d]),
  Buffer.from('IHDR', 'ascii'),
  Buffer.alloc(17, 0),
  Buffer.from([0x00, 0x00, 0x00, 0x00]),
  Buffer.from('IEND', 'ascii'),
  Buffer.from([0xae, 0x42, 0x60, 0x82]),
]);

const VALID_WEBP = Buffer.concat([
  Buffer.from('RIFF', 'ascii'),
  Buffer.from([0x10, 0x00, 0x00, 0x00]),
  Buffer.from('WEBP', 'ascii'),
  Buffer.from('VP8 ', 'ascii'),
  Buffer.from([0x04, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]),
]);

const REJECTED_PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'ascii');

describe('Review picture file validation (picture-only enforcement)', () => {
  it('accepts valid JPEG, PNG, and WebP pictures', () => {
    expect(detectAndValidateEvidenceFile(VALID_JPEG)).toEqual({
      format: 'image/jpeg',
      extension: 'jpg',
    });
    expect(detectAndValidateEvidenceFile(VALID_PNG)).toEqual({
      format: 'image/png',
      extension: 'png',
    });
    expect(detectAndValidateEvidenceFile(VALID_WEBP)).toEqual({
      format: 'image/webp',
      extension: 'webp',
    });
  });

  it('rejects PDFs, SVGs, empty, corrupt, and oversized files', () => {
    expect(() => detectAndValidateEvidenceFile(Buffer.alloc(0))).toThrow(/empty/i);
    expect(() => detectAndValidateEvidenceFile(REJECTED_PDF)).toThrow(/picture/i);
    expect(() => detectAndValidateEvidenceFile(Buffer.from('<svg>bad</svg>', 'utf8'))).toThrow(
      /picture/i,
    );
    expect(() =>
      detectAndValidateEvidenceFile(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x01])),
    ).toThrow(/corrupt/i);
    expect(() =>
      detectAndValidateEvidenceFile(Buffer.alloc(MAX_EVIDENCE_BYTES + 1, 0x20)),
    ).toThrow(/5 MB/i);
  });
});

databaseDescribe('Reviews, picture-only uploads & public photo viewing integration (US017-US018)', () => {
  let dbHandle: Awaited<ReturnType<typeof isolatedDatabase>>;
  let app: INestApplication;
  let origin: string;
  let db: Database;
  let catalog: DiscoveryRecordCatalog;
  let reviewsService: ReviewsService;
  let evidenceDir: string;

  let travelerAId: string;
  let travelerBId: string;
  let adminId: string;

  const tokenA = 'a'.repeat(43);
  const tokenB = 'b'.repeat(43);
  const tokenAdmin = 'c'.repeat(43);
  const originalSecret = process.env.AUTH_SECRET;
  const originalOrigin = process.env.APP_ORIGIN;
  const originalEvidenceDir = process.env.REVIEW_EVIDENCE_DIR;

  const authHeaders = (token: string, extra: Record<string, string> = {}) => ({
    Cookie: `vivu.sid=${token}`,
    Origin: 'http://127.0.0.1:5173',
    'X-Vivu-Request': '1',
    ...extra,
  });

  beforeAll(async () => {
    process.env.AUTH_SECRET = 'reviews-integration-test-secret-longer-than-32-chars';
    process.env.APP_ORIGIN = 'http://127.0.0.1:5173';
    evidenceDir = await mkdtemp(join(tmpdir(), 'vivu-review-evidence-'));
    process.env.REVIEW_EVIDENCE_DIR = evidenceDir;

    dbHandle = await isolatedDatabase();
    await migrate(dbHandle.pool);
    db = new Database(dbHandle.pool);

    const inserted = await db.orm
      .insert(users)
      .values([
        { email: 'traveler-a@example.com', displayName: 'Traveler A', role: 'TRAVELER' },
        { email: 'traveler-b@example.com', displayName: 'Traveler B', role: 'TRAVELER' },
        { email: 'admin-mod@example.com', displayName: 'Admin Mod', role: 'ADMIN' },
      ])
      .returning({ id: users.id, email: users.email });

    travelerAId = inserted.find((u) => u.email === 'traveler-a@example.com')!.id;
    travelerBId = inserted.find((u) => u.email === 'traveler-b@example.com')!.id;
    adminId = inserted.find((u) => u.email === 'admin-mod@example.com')!.id;

    const module = await Test.createTestingModule({
      controllers: [ReviewsController],
      providers: [
        {
          provide: Database,
          useValue: {
            pool: db.pool,
            orm: db.orm,
            transaction: db.transaction.bind(db),
            ormTransaction: db.ormTransaction.bind(db),
          },
        },
        DiscoveryRecordCatalog,
        PrivateEvidenceStorage,
        ReviewsService,
        SessionGuard,
        {
          provide: SessionService,
          useValue: {
            current: async (token?: string) => {
              if (token === tokenA) return { id: travelerAId, role: 'TRAVELER' };
              if (token === tokenB) return { id: travelerBId, role: 'TRAVELER' };
              if (token === tokenAdmin) return { id: adminId, role: 'ADMIN' };
              throw unauthorized();
            },
          },
        },
      ],
    }).compile();

    app = module.createNestApplication({ logger: false, bodyParser: false });
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    origin = await app.getUrl();
    catalog = module.get(DiscoveryRecordCatalog);
    reviewsService = module.get(ReviewsService);
  });

  beforeEach(async () => {
    catalog.resetDefaults();
    await db.orm.delete(reviewAttachments);
    await db.orm.delete(reviews);
  });

  afterEach(() => {
    catalog?.resetDefaults();
  });

  afterAll(async () => {
    await app?.close();
    await dbHandle?.close();
    if (evidenceDir) await rm(evidenceDir, { recursive: true, force: true }).catch(() => undefined);
    if (originalSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = originalSecret;
    if (originalOrigin === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = originalOrigin;
    if (originalEvidenceDir === undefined) delete process.env.REVIEW_EVIDENCE_DIR;
    else process.env.REVIEW_EVIDENCE_DIR = originalEvidenceDir;
  });

  it('returns empty state with count 0 and null averageRating when no eligible reviews exist (US018)', async () => {
    const response = await fetch(`${origin}/api/discovery/dragon-bridge/reviews`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      reviews: [],
      count: 0,
      averageRating: null,
    });
  });

  it('submits valid reviews without pictures or empty evidenceIds and aggregates ratings (US017-AC01, US017-AC02, US018-AC01, US018-AC02)', async () => {
    const first = await fetch(`${origin}/api/discovery/dragon-bridge/reviews`, {
      method: 'POST',
      headers: authHeaders(tokenA, {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'key-no-photo',
      }),
      body: JSON.stringify({
        rating: 4,
        content: 'Great evening breeze and skyline views.',
      }),
    });
    expect(first.status).toBe(201);
    const firstBody = await first.json();
    expect(firstBody).toMatchObject({
      submissionStatus: 'SUBMITTED',
      publicationState: 'PUBLISHED',
    });
    expect(firstBody.verified).toBeUndefined();

    const second = await fetch(`${origin}/api/discovery/dragon-bridge/reviews`, {
      method: 'POST',
      headers: authHeaders(tokenB, {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'key-empty-photo',
      }),
      body: JSON.stringify({
        rating: 5,
        content: 'Spectacular weekend fire show!',
        evidenceIds: [],
      }),
    });
    expect(second.status).toBe(201);

    const listRes = await fetch(`${origin}/api/discovery/dragon-bridge/reviews`);
    expect(listRes.status).toBe(200);
    const page = await listRes.json();
    expect(page.count).toBe(2);
    expect(page.averageRating).toBe(4.5);
    expect(page.reviews).toHaveLength(2);
    for (const item of page.reviews) {
      expect(item.photos).toEqual([]);
    }
  });

  it('rejects unauthenticated requests, invalid ratings, empty body, and invalid discovery records (US017-AC05, US017-AC10)', async () => {
    const unauth = await fetch(`${origin}/api/discovery/dragon-bridge/reviews`, {
      method: 'POST',
      headers: {
        Origin: 'http://127.0.0.1:5173',
        'X-Vivu-Request': '1',
        'Content-Type': 'application/json',
        'Idempotency-Key': 'unauth-key',
      },
      body: JSON.stringify({ rating: 5, content: 'Unauthenticated attempt' }),
    });
    expect(unauth.status).toBe(401);

    for (const badRating of [0, 6, 4.5, '5']) {
      const badRatingRes = await fetch(`${origin}/api/discovery/dragon-bridge/reviews`, {
        method: 'POST',
        headers: authHeaders(tokenA, {
          'Content-Type': 'application/json',
          'Idempotency-Key': `bad-rating-${String(badRating)}`,
        }),
        body: JSON.stringify({ rating: badRating, content: 'Valid text' }),
      });
      expect(badRatingRes.status).toBe(400);
    }

    const emptyBodyRes = await fetch(`${origin}/api/discovery/dragon-bridge/reviews`, {
      method: 'POST',
      headers: authHeaders(tokenA, {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'empty-body-key',
      }),
      body: JSON.stringify({ rating: 4, content: '    ' }),
    });
    expect(emptyBodyRes.status).toBe(400);

    const invalidRecordRes = await fetch(`${origin}/api/discovery/not-a-real-place/reviews`, {
      method: 'POST',
      headers: authHeaders(tokenA, {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'invalid-record-key',
      }),
      body: JSON.stringify({ rating: 4, content: 'Trying invalid record' }),
    });
    expect(invalidRecordRes.status).toBe(404);

    const stored = await db.orm.select().from(reviews);
    expect(stored).toHaveLength(0);
  });

  it('handles concurrent idempotent retries and rejects payload changes with same key (US017-AC06)', async () => {
    const key = 'concurrent-key-1';
    const payload = JSON.stringify({
      rating: 5,
      content: 'Retried review submission.',
    });

    const [r1, r2] = await Promise.all([
      fetch(`${origin}/api/discovery/hoi-an/reviews`, {
        method: 'POST',
        headers: authHeaders(tokenA, {
          'Content-Type': 'application/json',
          'Idempotency-Key': key,
        }),
        body: payload,
      }),
      fetch(`${origin}/api/discovery/hoi-an/reviews`, {
        method: 'POST',
        headers: authHeaders(tokenA, {
          'Content-Type': 'application/json',
          'Idempotency-Key': key,
        }),
        body: payload,
      }),
    ]);

    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
    const body1 = await r1.json();
    const body2 = await r2.json();
    expect(body1.reviewId).toBe(body2.reviewId);

    const conflict = await fetch(`${origin}/api/discovery/hoi-an/reviews`, {
      method: 'POST',
      headers: authHeaders(tokenA, {
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      }),
      body: JSON.stringify({
        rating: 3,
        content: 'Changed payload with reused key.',
      }),
    });
    expect(conflict.status).toBe(409);

    const stored = await db.orm.select().from(reviews);
    expect(stored).toHaveLength(1);
  });

  it('rejects non-pictures (PDF/text/RECEIPT), enforces upload ownership on submit, and lets everyone view published review pictures', async () => {
    // Non-picture PDF rejected with 415
    const pdfForm = new FormData();
    pdfForm.append('kind', 'PHOTO');
    pdfForm.append('file', new Blob([REJECTED_PDF], { type: 'application/pdf' }), 'receipt.pdf');
    const pdfUpload = await fetch(`${origin}/api/discovery/dragon-bridge/review-evidence`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: pdfForm,
    });
    expect(pdfUpload.status).toBe(415);

    // RECEIPT kind rejected with 400
    const receiptKindForm = new FormData();
    receiptKindForm.append('kind', 'RECEIPT');
    receiptKindForm.append('file', new Blob([VALID_PNG], { type: 'image/png' }), 'photo.png');
    const receiptKindUpload = await fetch(`${origin}/api/discovery/dragon-bridge/review-evidence`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: receiptKindForm,
    });
    expect(receiptKindUpload.status).toBe(400);

    // Valid PNG picture upload by Traveler A for dragon-bridge
    const photoForm = new FormData();
    photoForm.append('kind', 'PHOTO');
    photoForm.append('file', new Blob([VALID_PNG], { type: 'image/png' }), 'bridge.png');
    const photoUpload = await fetch(`${origin}/api/discovery/dragon-bridge/review-evidence`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: photoForm,
    });
    expect(photoUpload.status).toBe(201);
    const { evidenceId, uploadStatus } = await photoUpload.json();
    expect(uploadStatus).toBe('COMPLETE');

    // Traveler B cannot attach Traveler A's picture
    const foreignAttach = await fetch(`${origin}/api/discovery/dragon-bridge/reviews`, {
      method: 'POST',
      headers: authHeaders(tokenB, {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'foreign-photo-key',
      }),
      body: JSON.stringify({
        rating: 5,
        content: 'Trying to steal picture',
        evidenceIds: [evidenceId],
      }),
    });
    expect(foreignAttach.status).toBe(400);

    // Traveler A cannot attach dragon-bridge picture to hoi-an
    const wrongRecordAttach = await fetch(`${origin}/api/discovery/hoi-an/reviews`, {
      method: 'POST',
      headers: authHeaders(tokenA, {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'wrong-record-photo-key',
      }),
      body: JSON.stringify({
        rating: 5,
        content: 'Wrong record picture',
        evidenceIds: [evidenceId],
      }),
    });
    expect(wrongRecordAttach.status).toBe(400);

    // Unfinished picture upload cannot be attached
    const [unfinished] = await db.orm
      .insert(reviewAttachments)
      .values({
        ownerUserId: travelerAId,
        discoveryRecordId: 'dragon-bridge',
        kind: 'PHOTO',
        privateStorageReference: `ev_${randomUUID()}.png`,
        detectedFormat: 'image/png',
        sizeBytes: 100,
        uploadStatus: 'UPLOADING',
      })
      .returning({ id: reviewAttachments.id });

    const unfinishedAttach = await fetch(`${origin}/api/discovery/dragon-bridge/reviews`, {
      method: 'POST',
      headers: authHeaders(tokenA, {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'unfinished-photo-key',
      }),
      body: JSON.stringify({
        rating: 5,
        content: 'Unfinished upload attempt',
        evidenceIds: [unfinished.id],
      }),
    });
    expect(unfinishedAttach.status).toBe(400);

    // Traveler A submits review with their valid picture
    const submitWithPhoto = await fetch(`${origin}/api/discovery/dragon-bridge/reviews`, {
      method: 'POST',
      headers: authHeaders(tokenA, {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'valid-photo-review',
      }),
      body: JSON.stringify({
        rating: 5,
        content: 'Fire show photo from the east riverbank!',
        evidenceIds: [evidenceId],
      }),
    });
    expect(submitWithPhoto.status).toBe(201);
    const { reviewId } = await submitWithPhoto.json();

    // Public read includes public photo URL (no internal ev_ storage path, no verified badge)
    const publicRes = await fetch(`${origin}/api/discovery/dragon-bridge/reviews`);
    const publicText = await publicRes.text();
    expect(publicText).not.toContain('privateStorageReference');
    expect(publicText).not.toContain('ev_');
    expect(publicText).not.toContain('verified');
    const publicJson = JSON.parse(publicText);
    expect(publicJson.count).toBe(1);
    expect(publicJson.reviews[0].photos).toEqual([
      {
        id: evidenceId,
        url: `/api/discovery/dragon-bridge/reviews/${reviewId}/photos/${evidenceId}`,
      },
    ]);

    // Unauthenticated visitor (and any other user) can fetch and view the published review picture!
    const publicPhotoRes = await fetch(`${origin}${publicJson.reviews[0].photos[0].url}`);
    expect(publicPhotoRes.status).toBe(200);
    expect(publicPhotoRes.headers.get('content-type')).toBe('image/png');
    expect(publicPhotoRes.headers.get('x-content-type-options')).toBe('nosniff');
    const downloadedBytes = Buffer.from(await publicPhotoRes.arrayBuffer());
    expect(downloadedBytes.equals(VALID_PNG)).toBe(true);

    // When Admin hides the review (WBS 3.9), its picture is also hidden (404) until restored!
    await fetch(`${origin}/api/reviews/${reviewId}/hide`, {
      method: 'POST',
      headers: authHeaders(tokenAdmin),
    });
    const hiddenPhotoRes = await fetch(`${origin}${publicJson.reviews[0].photos[0].url}`);
    expect(hiddenPhotoRes.status).toBe(404);

    await fetch(`${origin}/api/reviews/${reviewId}/restore`, {
      method: 'POST',
      headers: authHeaders(tokenAdmin),
    });
    const restoredPhotoRes = await fetch(`${origin}${publicJson.reviews[0].photos[0].url}`);
    expect(restoredPhotoRes.status).toBe(200);

    // AI summary inputs still use text excerpts only
    const summaryInputs = await reviewsService.getPublicSummaryInputs('dragon-bridge');
    expect(summaryInputs.excerpts).toHaveLength(1);
    expect(JSON.stringify(summaryInputs)).not.toContain('ev_');
  });

  it('coordinates hide, restore (WBS 3.9), nonpublic exclusion, removal, and unavailable records (US018-AC03, US018-AC05)', async () => {
    const r1 = await (
      await fetch(`${origin}/api/discovery/ba-na/reviews`, {
        method: 'POST',
        headers: authHeaders(tokenA, {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'mod-key-1',
        }),
        body: JSON.stringify({ rating: 5, content: 'Amazing bridge in the clouds.' }),
      })
    ).json();

    const r2 = await (
      await fetch(`${origin}/api/discovery/ba-na/reviews`, {
        method: 'POST',
        headers: authHeaders(tokenB, {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'mod-key-2',
        }),
        body: JSON.stringify({ rating: 3, content: 'Crowded in the afternoon.' }),
      })
    ).json();

    await db.orm.insert(reviews).values([
      {
        discoveryRecordId: 'ba-na',
        authorUserId: travelerAId,
        rating: 1,
        content: 'Submitted nonpublic fixture',
        publicationState: 'SUBMITTED',
      },
      {
        discoveryRecordId: 'ba-na',
        authorUserId: travelerBId,
        rating: 1,
        content: 'Rejected fixture',
        publicationState: 'REJECTED',
      },
    ]);

    const initial = await (await fetch(`${origin}/api/discovery/ba-na/reviews`)).json();
    expect(initial.count).toBe(2);
    expect(initial.averageRating).toBe(4);

    const forbiddenHide = await fetch(`${origin}/api/reviews/${r2.reviewId}/hide`, {
      method: 'POST',
      headers: authHeaders(tokenA),
    });
    expect(forbiddenHide.status).toBe(403);

    const beforeHideSummary = await reviewsService.getPublicSummaryInputs('ba-na');
    const hideRes = await fetch(`${origin}/api/reviews/${r2.reviewId}/hide`, {
      method: 'POST',
      headers: authHeaders(tokenAdmin),
    });
    expect(hideRes.status).toBe(200);

    const afterHide = await (await fetch(`${origin}/api/discovery/ba-na/reviews`)).json();
    expect(afterHide.count).toBe(1);
    expect(afterHide.averageRating).toBe(5);
    const afterHideSummary = await reviewsService.getPublicSummaryInputs('ba-na');
    expect(afterHideSummary.evidenceVersion).toBeGreaterThan(beforeHideSummary.evidenceVersion);

    const restoreRes = await fetch(`${origin}/api/reviews/${r2.reviewId}/restore`, {
      method: 'POST',
      headers: authHeaders(tokenAdmin),
    });
    expect(restoreRes.status).toBe(200);

    const afterRestore = await (await fetch(`${origin}/api/discovery/ba-na/reviews`)).json();
    expect(afterRestore.count).toBe(2);
    expect(afterRestore.averageRating).toBe(4);

    const removeRes = await fetch(`${origin}/api/reviews/${r1.reviewId}`, {
      method: 'DELETE',
      headers: authHeaders(tokenA),
    });
    expect(removeRes.status).toBe(200);

    const afterRemove = await (await fetch(`${origin}/api/discovery/ba-na/reviews`)).json();
    expect(afterRemove.count).toBe(1);
    expect(afterRemove.averageRating).toBe(3);

    const [removedRow] = await db.orm
      .select({ publicationState: reviews.publicationState })
      .from(reviews)
      .where(eq(reviews.id, r1.reviewId));
    expect(removedRow.publicationState).toBe('REMOVED');

    catalog.setAvailability('ba-na', false);
    const unavailableRes = await fetch(`${origin}/api/discovery/ba-na/reviews`);
    expect(unavailableRes.status).toBe(404);
  });
});
