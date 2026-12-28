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
import { deflateSync } from 'node:zlib';
import { configureApp } from '../src/app.js';
import { SessionGuard } from '../src/auth.js';
import { AccountError } from '../src/accounts/errors.js';
import { RateLimiter } from '../src/accounts/rate-limit.js';
import { SessionService, unauthorized } from '../src/accounts/sessions.js';
import type { Database } from '../src/database.js';
import { DiscoveryRecordCatalog } from '../src/reviews/discovery-records.js';
import { PrivateEvidenceStorage } from '../src/reviews/evidence-storage.js';
import { ReviewsController } from '../src/reviews/reviews.controller.js';
import { ReviewsRequestGuard } from '../src/reviews/reviews-request.guard.js';
import { ReviewsService } from '../src/reviews/reviews.service.js';

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let k = 0; k < 8; k++) {
      crc = (crc & 1) !== 0 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData), 0);
  return Buffer.concat([len, typeAndData, crc]);
}

const REAL_1X1_PNG = (() => {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const idat = deflateSync(Buffer.from([0, 5, 59, 48]));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
})();

const tokenTraveler = 't'.repeat(43);
const tokenAdmin = 'a'.repeat(43);

describe('Reviews HTTP boundary, CSRF/multipart, and private evidence protection (US017-US018)', () => {
  let app: INestApplication;
  let origin: string;
  let evidenceDir: string;
  const originalSecret = process.env.AUTH_SECRET;
  const originalOrigin = process.env.APP_ORIGIN;
  const originalEvidenceDir = process.env.REVIEW_EVIDENCE_DIR;

  const mockRateLimiter = {
    check: jest.fn<RateLimiter['check']>().mockResolvedValue(undefined),
  };

  const mockReviewsService = {
    uploadEvidence: jest.fn<ReviewsService['uploadEvidence']>(),
    getPrivateEvidence: jest.fn<ReviewsService['getPrivateEvidence']>(),
    getPublicAttachment: jest.fn<ReviewsService['getPublicAttachment']>(),
    submitReview: jest.fn<ReviewsService['submitReview']>(),
    listPublicReviews: jest.fn<ReviewsService['listPublicReviews']>(),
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
        PrivateEvidenceStorage,
        ReviewsRequestGuard,
        { provide: RateLimiter, useValue: mockRateLimiter },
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
    mockRateLimiter.check.mockResolvedValue(undefined);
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

  it('returns public reviews without authentication and never exposes attachment fields', async () => {
    mockReviewsService.listPublicReviews.mockResolvedValue({
      reviews: [
        {
          id: '33333333-3333-4333-8333-333333333333',
          rating: 5,
          content: 'Great view!',
          submittedAt: '2026-11-15T10:00:00.000Z',
        },
      ],
      count: 1,
      averageRating: 5,
    });

    const response = await fetch(`${origin}/api/discovery/dragon-bridge/reviews`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      reviews: [
        {
          id: '33333333-3333-4333-8333-333333333333',
          rating: 5,
          content: 'Great view!',
          submittedAt: '2026-11-15T10:00:00.000Z',
        },
      ],
      count: 1,
      averageRating: 5,
    });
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

  it('accepts multipart PHOTO and RECEIPT uploads with CSRF protection and rejects oversized files with 413 (US017-AC04)', async () => {
    mockReviewsService.uploadEvidence.mockResolvedValue({
      evidenceId: '11111111-1111-4111-8111-111111111111',
      uploadStatus: 'COMPLETE',
    });

    // Missing CSRF header rejected with 403
    const csrfForm = new FormData();
    csrfForm.append('kind', 'PHOTO');
    csrfForm.append('file', new Blob([REAL_1X1_PNG], { type: 'image/png' }), 'photo.png');
    const missingCsrf = await fetch(`${origin}/api/discovery/dragon-bridge/review-evidence`, {
      method: 'POST',
      headers: { Cookie: `vivu.sid=${tokenTraveler}` },
      body: csrfForm,
    });
    expect(missingCsrf.status).toBe(403);

    // Valid multipart RECEIPT upload reaches service with file buffer & kind
    const validForm = new FormData();
    validForm.append('kind', 'RECEIPT');
    validForm.append('file', new Blob([REAL_1X1_PNG], { type: 'image/png' }), 'receipt.png');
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
    expect(mockReviewsService.uploadEvidence).toHaveBeenCalledWith(
      { id: 'traveler-1', role: 'TRAVELER' },
      'dragon-bridge',
      'RECEIPT',
      expect.objectContaining({ buffer: expect.any(Buffer) }),
    );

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

  it('requires authentication for private evidence downloads and sets no-store/nosniff/CSP headers (US017-AC08)', async () => {
    const unauth = await fetch(
      `${origin}/api/discovery/dragon-bridge/review-evidence/11111111-1111-4111-8111-111111111111`,
    );
    expect(unauth.status).toBe(401);
    expect(mockReviewsService.getPrivateEvidence).not.toHaveBeenCalled();

    mockReviewsService.getPrivateEvidence.mockResolvedValue({
      buffer: REAL_1X1_PNG,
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
    expect(response.headers.get('content-security-policy')).toBe("default-src 'none'");
    expect(response.headers.get('content-disposition')).toContain('attachment');
  });

  it('rejects invalid ratings (0, 6, 4.5, string) and whitespace-only content (US017 boundary)', async () => {
    const invalidPayloads = [
      { rating: 0, content: 'Too low rating' },
      { rating: 6, content: 'Too high rating' },
      { rating: 4.5, content: 'Fractional rating' },
      { rating: '5', content: 'String rating' },
      { rating: 5, content: '   ' },
      { rating: 5, content: '' },
    ];

    for (const [index, body] of invalidPayloads.entries()) {
      const response = await fetch(`${origin}/api/discovery/dragon-bridge/reviews`, {
        method: 'POST',
        headers: authHeaders(tokenTraveler, {
          'Content-Type': 'application/json',
          'Idempotency-Key': `invalid-${index}`,
        }),
        body: JSON.stringify(body),
      });
      expect(response.status).toBe(400);
    }
    expect(mockReviewsService.submitReview).not.toHaveBeenCalled();
  });

  it.each(['dragon-bridge', 'place-my-khe', 'non-existent-place-id'])(
    'rejects preview or unknown slug %s before querying',
    async (id) => {
      const query = jest.fn();
      const catalog = new DiscoveryRecordCatalog({ pool: { query } } as unknown as Database);
      await expect(catalog.assertAvailableAsync(id)).rejects.toMatchObject({ status: 404 });
      expect(query).not.toHaveBeenCalled();
    },
  );

  it('serves consented public PHOTO attachments with nosniff and CSP headers', async () => {
    const reviewId = '22222222-2222-4222-8222-222222222222';
    const attachmentId = '33333333-3333-4333-8333-333333333333';
    mockReviewsService.getPublicAttachment.mockResolvedValue({
      buffer: REAL_1X1_PNG,
      contentType: 'image/png',
      filename: `attachment-${attachmentId}.png`,
    });

    const response = await fetch(
      `${origin}/api/discovery/dragon-bridge/reviews/${reviewId}/attachments/${attachmentId}`,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('image/png');
    expect(response.headers.get('content-disposition')).toContain('inline');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('content-security-policy')).toBe("default-src 'none'");
    expect(mockReviewsService.getPublicAttachment).toHaveBeenCalledWith(
      'dragon-bridge',
      reviewId,
      attachmentId,
    );
  });

  it.each(['', '/'])('uses both upload quotas for review-evidence%s', async (suffix) => {
    mockRateLimiter.check.mockClear();
    const form = new FormData();
    form.append('kind', 'PHOTO');
    form.append('file', new Blob([REAL_1X1_PNG], { type: 'image/png' }), 'photo.png');
    const response = await fetch(origin + '/api/discovery/dragon-bridge/review-evidence' + suffix, {
      method: 'POST',
      headers: authHeaders(tokenTraveler),
      body: form,
    });
    expect(response.status).toBe(201);
    expect(mockRateLimiter.check.mock.calls).toEqual([
      ['reviewEvidenceUpload', 'account:traveler-1'],
      ['reviewEvidenceUploadIp', expect.stringMatching(/^ip:/)],
    ]);
  });

  it('rate limits POST review-evidence and POST reviews before invoking handlers (429)', async () => {
    mockRateLimiter.check.mockRejectedValueOnce(
      new AccountError(
        429,
        'RATE_LIMITED',
        'Too many requests. Please try again shortly.',
        undefined,
        60,
      ),
    );
    const form = new FormData();
    form.append('kind', 'PHOTO');
    form.append('file', new Blob([REAL_1X1_PNG], { type: 'image/png' }), 'photo.png');
    const limitedUpload = await fetch(`${origin}/api/discovery/dragon-bridge/review-evidence`, {
      method: 'POST',
      headers: authHeaders(tokenTraveler),
      body: form,
    });
    expect(limitedUpload.status).toBe(429);
    expect(mockReviewsService.uploadEvidence).not.toHaveBeenCalled();

    mockRateLimiter.check.mockRejectedValueOnce(
      new AccountError(
        429,
        'RATE_LIMITED',
        'Too many requests. Please try again shortly.',
        undefined,
        60,
      ),
    );
    const limitedSubmit = await fetch(`${origin}/api/discovery/dragon-bridge/reviews`, {
      method: 'POST',
      headers: authHeaders(tokenTraveler, {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'rate-limited-key',
      }),
      body: JSON.stringify({ rating: 5, content: 'Trying to spam reviews.' }),
    });
    expect(limitedSubmit.status).toBe(429);
    expect(mockReviewsService.submitReview).not.toHaveBeenCalled();
  });

  it('returns 404 NotFoundException when a private storage file is missing (ENOENT)', async () => {
    const storage = new PrivateEvidenceStorage();
    await expect(storage.read('ev_00000000-0000-4000-8000-000000000000.png')).rejects.toMatchObject(
      { status: 404 },
    );
  });
});
