import 'reflect-metadata';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { configureApp } from '../src/app.js';
import { SessionGuard } from '../src/auth.js';
import { SessionService, unauthorized } from '../src/accounts/sessions.js';
import { DiscoveryRecordCatalog } from '../src/reviews/discovery-records.js';
import { PrivateEvidenceStorage } from '../src/reviews/evidence-storage.js';
import { ReviewsController } from '../src/reviews/reviews.controller.js';
import { ReviewsService } from '../src/reviews/reviews.service.js';

const VALID_PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from([0x00, 0x00, 0x00, 0x0d]),
  Buffer.from('IHDR', 'ascii'),
  Buffer.alloc(17, 0),
  Buffer.from([0x00, 0x00, 0x00, 0x00]),
  Buffer.from('IEND', 'ascii'),
  Buffer.from([0xae, 0x42, 0x60, 0x82]),
]);

const tokenTraveler = 't'.repeat(43);
const tokenAdmin = 'a'.repeat(43);

describe('Reviews HTTP boundary, CSRF/multipart, and validation (US017-US018)', () => {
  let app: INestApplication;
  let origin: string;
  let evidenceDir: string;
  const originalSecret = process.env.AUTH_SECRET;
  const originalOrigin = process.env.APP_ORIGIN;
  const originalEvidenceDir = process.env.REVIEW_EVIDENCE_DIR;

  const mockReviewsService = {
    uploadEvidence: jest.fn<ReviewsService['uploadEvidence']>(),
    getPrivateEvidence: jest.fn<ReviewsService['getPrivateEvidence']>(),
    getPublicReviewPhoto: jest.fn<ReviewsService['getPublicReviewPhoto']>(),
    submitReview: jest.fn<ReviewsService['submitReview']>(),
    listPublicReviews: jest.fn<ReviewsService['listPublicReviews']>(),
    hideReview: jest.fn<ReviewsService['hideReview']>(),
    restoreReview: jest.fn<ReviewsService['restoreReview']>(),
    removeReview: jest.fn<ReviewsService['removeReview']>(),
  };

  const authHeaders = (token: string, extra: Record<string, string> = {}) => ({
    Cookie: `vivu.sid=${token}`,
    Origin: 'http://127.0.0.1:5173',
    'X-Vivu-Request': '1',
    ...extra,
  });

  beforeAll(async () => {
    process.env.AUTH_SECRET = 'reviews-http-boundary-secret-longer-than-32-chars';
    process.env.APP_ORIGIN = 'http://127.0.0.1:5173';
    evidenceDir = await mkdtemp(join(tmpdir(), 'vivu-http-evidence-'));
    process.env.REVIEW_EVIDENCE_DIR = evidenceDir;

    const module = await Test.createTestingModule({
      controllers: [ReviewsController],
      providers: [
        DiscoveryRecordCatalog,
        PrivateEvidenceStorage,
        { provide: ReviewsService, useValue: mockReviewsService },
        SessionGuard,
        {
          provide: SessionService,
          useValue: {
            current: async (token?: string) => {
              if (token === tokenTraveler) return { id: 'traveler-1', role: 'TRAVELER' };
              if (token === tokenAdmin) return { id: 'admin-1', role: 'ADMIN' };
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
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await app?.close();
    if (evidenceDir) await rm(evidenceDir, { recursive: true, force: true }).catch(() => undefined);
    if (originalSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = originalSecret;
    if (originalOrigin === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = originalOrigin;
    if (originalEvidenceDir === undefined) delete process.env.REVIEW_EVIDENCE_DIR;
    else process.env.REVIEW_EVIDENCE_DIR = originalEvidenceDir;
  });

  it('allows public GET /api/discovery/:recordId/reviews and public review photo viewing without authentication', async () => {
    const reviewId = '33333333-3333-4333-8333-333333333333';
    const photoId = '44444444-4444-4444-8444-444444444444';
    const photoUrl = `/api/discovery/dragon-bridge/reviews/${reviewId}/photos/${photoId}`;
    mockReviewsService.listPublicReviews.mockResolvedValue({
      reviews: [
        {
          id: reviewId,
          rating: 5,
          content: 'Great view!',
          submittedAt: '2026-11-15T10:00:00.000Z',
          photos: [{ id: photoId, url: photoUrl }],
        },
      ],
      count: 1,
      averageRating: 5,
    });
    mockReviewsService.getPublicReviewPhoto.mockResolvedValue({
      buffer: VALID_PNG,
      contentType: 'image/png',
    });

    const response = await fetch(`${origin}/api/discovery/dragon-bridge/reviews`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      reviews: [
        {
          id: reviewId,
          rating: 5,
          content: 'Great view!',
          submittedAt: '2026-11-15T10:00:00.000Z',
          photos: [{ id: photoId, url: photoUrl }],
        },
      ],
      count: 1,
      averageRating: 5,
    });

    const photoRes = await fetch(`${origin}${photoUrl}`);
    expect(photoRes.status).toBe(200);
    expect(photoRes.headers.get('content-type')).toContain('image/png');
    expect(photoRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(photoRes.headers.get('content-security-policy')).toBe("default-src 'none'");
  });

  it('rejects unauthenticated review submissions and unknown payload fields (US017-AC05)', async () => {
    const unauth = await fetch(`${origin}/api/discovery/dragon-bridge/reviews`, {
      method: 'POST',
      headers: {
        Origin: 'http://127.0.0.1:5173',
        'X-Vivu-Request': '1',
        'Content-Type': 'application/json',
        'Idempotency-Key': 'k1',
      },
      body: JSON.stringify({ rating: 5, content: 'Nice place' }),
    });
    expect(unauth.status).toBe(401);

    const extraField = await fetch(`${origin}/api/discovery/dragon-bridge/reviews`, {
      method: 'POST',
      headers: authHeaders(tokenTraveler, {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'k2',
      }),
      body: JSON.stringify({ rating: 5, content: 'Nice place', authorUserId: 'spoofed' }),
    });
    expect(extraField.status).toBe(400);
    expect(mockReviewsService.submitReview).not.toHaveBeenCalled();
  });

  it('accepts multipart evidence uploads with CSRF protection and rejects oversized files with 413 (US017-AC04)', async () => {
    mockReviewsService.uploadEvidence.mockResolvedValue({
      evidenceId: '11111111-1111-4111-8111-111111111111',
      uploadStatus: 'COMPLETE',
    });

    // Missing CSRF header rejected with 403
    const csrfForm = new FormData();
    csrfForm.append('kind', 'PHOTO');
    csrfForm.append('file', new Blob([VALID_PNG], { type: 'image/png' }), 'photo.png');
    const missingCsrf = await fetch(`${origin}/api/discovery/dragon-bridge/review-evidence`, {
      method: 'POST',
      headers: { Cookie: `vivu.sid=${tokenTraveler}` },
      body: csrfForm,
    });
    expect(missingCsrf.status).toBe(403);

    // Valid multipart upload reaches service with file buffer & kind
    const validForm = new FormData();
    validForm.append('kind', 'PHOTO');
    validForm.append('file', new Blob([VALID_PNG], { type: 'image/png' }), 'photo.png');
    const ok = await fetch(`${origin}/api/discovery/dragon-bridge/review-evidence`, {
      method: 'POST',
      headers: authHeaders(tokenTraveler),
      body: validForm,
    });
    expect(ok.status).toBe(201);
    expect(await ok.json()).toEqual({
      evidenceId: '11111111-1111-4111-8111-111111111111',
      uploadStatus: 'COMPLETE',
    });
    expect(mockReviewsService.uploadEvidence).toHaveBeenCalledTimes(1);

    // Oversized file (>5MB) rejected at multer boundary with 413
    const oversizedForm = new FormData();
    oversizedForm.append('kind', 'PHOTO');
    oversizedForm.append(
      'file',
      new Blob([Buffer.alloc(5 * 1024 * 1024 + 128, 0x41)], { type: 'image/png' }),
      'huge.png',
    );
    const tooLarge = await fetch(`${origin}/api/discovery/dragon-bridge/review-evidence`, {
      method: 'POST',
      headers: authHeaders(tokenTraveler),
      body: oversizedForm,
    });
    expect(tooLarge.status).toBe(413);
  });

  it('forwards private evidence downloads with strict no-store and nosniff headers (US017-AC08)', async () => {
    mockReviewsService.getPrivateEvidence.mockResolvedValue({
      buffer: VALID_PNG,
      contentType: 'image/png',
      filename: 'evidence-11111111-1111-4111-8111-111111111111.png',
    });

    const response = await fetch(
      `${origin}/api/discovery/dragon-bridge/review-evidence/11111111-1111-4111-8111-111111111111`,
      { headers: { Cookie: `vivu.sid=${tokenTraveler}` } },
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('image/png');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('content-disposition')).toContain('attachment');
  });

  it('routes hide and restore moderation actions for WBS 3.9', async () => {
    const reviewId = '22222222-2222-4222-8222-222222222222';
    mockReviewsService.hideReview.mockResolvedValue({
      reviewId,
      discoveryRecordId: 'dragon-bridge',
      publicationState: 'HIDDEN',
      evidenceVersion: 2,
    });
    mockReviewsService.restoreReview.mockResolvedValue({
      reviewId,
      discoveryRecordId: 'dragon-bridge',
      publicationState: 'PUBLISHED',
      evidenceVersion: 3,
    });

    const hide = await fetch(`${origin}/api/reviews/${reviewId}/hide`, {
      method: 'POST',
      headers: authHeaders(tokenAdmin),
    });
    expect(hide.status).toBe(200);
    expect(await hide.json()).toMatchObject({ publicationState: 'HIDDEN', evidenceVersion: 2 });

    const restore = await fetch(`${origin}/api/reviews/${reviewId}/restore`, {
      method: 'POST',
      headers: authHeaders(tokenAdmin),
    });
    expect(restore.status).toBe(200);
    expect(await restore.json()).toMatchObject({ publicationState: 'PUBLISHED', evidenceVersion: 3 });
  });
});
