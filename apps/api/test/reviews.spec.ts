import 'reflect-metadata';
import sharp from 'sharp';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { eq } from 'drizzle-orm';
import { configureApp } from '../src/app.js';
import { SessionGuard } from '../src/auth.js';
import { RateLimiter } from '../src/accounts/rate-limit.js';
import { SessionService, unauthorized } from '../src/accounts/sessions.js';
import { ROOT } from '../src/config.js';
import { Database } from '../src/database.js';
import { discoveryRecords, reviewAttachments, reviews, users } from '../src/db/index.js';
import { migrate } from '../src/migrations.js';
import { ModerationModule } from '../src/moderation/moderation.module.js';
import { PgListingStore, PgReviewStore } from '../src/moderation/pg-moderation.stores.js';
import { PgPublicReviewSource } from '../src/review-summary/pg-public-review.source.js';
import { ReviewSummaryModule } from '../src/review-summary/review-summary.module.js';
import { REVIEW_SUMMARY_MODEL } from '../src/review-summary/review-summary.service.js';
import { DiscoveryRecordCatalog } from '../src/reviews/discovery-records.js';
import {
  MAX_EVIDENCE_BYTES,
  PrivateEvidenceStorage,
  detectAndValidateEvidenceFile,
} from '../src/reviews/evidence-storage.js';
import { ReviewsController } from '../src/reviews/reviews.controller.js';
import { ReviewsRequestGuard } from '../src/reviews/reviews-request.guard.js';
import { ReviewsService } from '../src/reviews/reviews.service.js';
import { databaseDescribe, isolatedDatabase } from './db-helper.js';

function crc32ForPng(buf: Buffer): number {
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
  crc.writeUInt32BE(crc32ForPng(typeAndData), 0);
  return Buffer.concat([len, typeAndData, crc]);
}

/** Builds a real, standards-compliant, zlib-compressed 2x2 RGB PNG image. */
function buildRealPng(): Buffer {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(2, 0); // width = 2
  ihdr.writeUInt32BE(2, 4); // height = 2
  ihdr[8] = 8; // bitDepth = 8
  ihdr[9] = 2; // colorType = 2 (Truecolor RGB)
  ihdr[10] = 0; // compression = deflate
  ihdr[11] = 0; // filter = adaptive
  ihdr[12] = 0; // interlace = none

  // Two scanlines: each starts with filter byte 0 followed by 2 RGB pixels (6 bytes)
  const rawScanlines = Buffer.from([0, 12, 94, 76, 240, 200, 110, 0, 20, 115, 92, 250, 220, 140]);
  const idat = deflateSync(rawScanlines);

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Builds a real, standards-compliant 8x8 grayscale baseline JPEG (SOF0) with
 * quantization table (DQT), DC & AC Huffman tables (DHT), and Huffman-encoded 8x8 MCU scan (SOS).
 */
function buildRealBaselineJpeg(): Buffer {
  const soi = Buffer.from([0xff, 0xd8]);
  const app0 = Buffer.from([
    0xff,
    0xe0,
    0x00,
    0x10,
    0x4a,
    0x46,
    0x49,
    0x46,
    0x00, // "JFIF\0"
    0x01,
    0x01,
    0x00,
    0x00,
    0x01,
    0x00,
    0x01,
    0x00,
    0x00,
  ]);

  // DQT: 8-bit quantization table 0 (64 entries filled with 16)
  const dqtPayload = Buffer.concat([Buffer.from([0x00]), Buffer.alloc(64, 16)]);
  const dqtLen = Buffer.alloc(2);
  dqtLen.writeUInt16BE(dqtPayload.length + 2, 0);
  const dqt = Buffer.concat([Buffer.from([0xff, 0xdb]), dqtLen, dqtPayload]);

  // SOF0: 8-bit precision, 8x8 dimensions, 1 grayscale component (id=1, H=1, V=1, Q=0)
  const sof0 = Buffer.from([
    0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x08, 0x00, 0x08, 0x01, 0x01, 0x11, 0x00,
  ]);

  // DHT DC table 0: 1 code of 1-bit length -> symbol 0 (DC diff = 0, code '0')
  const dcCounts = Buffer.alloc(16, 0);
  dcCounts[0] = 1;
  const dhtDcPayload = Buffer.concat([Buffer.from([0x00]), dcCounts, Buffer.from([0x00])]);
  const dhtDcLen = Buffer.alloc(2);
  dhtDcLen.writeUInt16BE(dhtDcPayload.length + 2, 0);
  const dhtDc = Buffer.concat([Buffer.from([0xff, 0xc4]), dhtDcLen, dhtDcPayload]);

  // DHT AC table 0: 1 code of 1-bit length -> symbol 0x00 (EOB, code '0')
  const acCounts = Buffer.alloc(16, 0);
  acCounts[0] = 1;
  const dhtAcPayload = Buffer.concat([Buffer.from([0x10]), acCounts, Buffer.from([0x00])]);
  const dhtAcLen = Buffer.alloc(2);
  dhtAcLen.writeUInt16BE(dhtAcPayload.length + 2, 0);
  const dhtAc = Buffer.concat([Buffer.from([0xff, 0xc4]), dhtAcLen, dhtAcPayload]);

  // SOS: 1 component (id=1, DC=0, AC=0), Ss=0, Se=63, AhAl=0
  // Entropy bits: DC code '0' (diff 0) + AC code '0' (EOB) + 1-bit padding -> 0b00111111 = 0x3f
  const sos = Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x3f]);

  const eoi = Buffer.from([0xff, 0xd9]);
  return Buffer.concat([soi, app0, dqt, sof0, dhtDc, dhtAc, sos, eoi]);
}

/** Builds a real, minimal single-page PDF 1.4 document with Catalog, Pages, Page, xref, and EOF. */
function buildRealPdfReceipt(): Buffer {
  const pdf = [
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
  ].join('\n');
  return Buffer.from(pdf, 'ascii');
}

const REAL_PNG = buildRealPng();
const REAL_JPEG = buildRealBaselineJpeg();
const REAL_WEBP = Buffer.from('UklGRhwAAABXRUJQVlA4TA8AAAAvAAAAAAcQ/Y/+ByKi/wEA', 'base64');
const REAL_PDF = buildRealPdfReceipt();

describe('Review evidence file decoding & receipt/photo validation (US017-AC04)', () => {
  it('decodes and accepts real PNG, baseline JPEG, WebP, repository PNG assets, and PDF receipts', async () => {
    await expect(detectAndValidateEvidenceFile(REAL_JPEG, 'PHOTO')).resolves.toMatchObject({
      format: 'image/jpeg',
      extension: 'jpg',
    });
    await expect(detectAndValidateEvidenceFile(REAL_PNG, 'PHOTO')).resolves.toMatchObject({
      format: 'image/png',
      extension: 'png',
    });
    await expect(detectAndValidateEvidenceFile(REAL_WEBP, 'PHOTO')).resolves.toMatchObject({
      format: 'image/webp',
      extension: 'webp',
    });
    await expect(detectAndValidateEvidenceFile(REAL_PDF, 'RECEIPT')).resolves.toMatchObject({
      format: 'application/pdf',
      extension: 'pdf',
    });
    await expect(detectAndValidateEvidenceFile(REAL_JPEG, 'RECEIPT')).resolves.toMatchObject({
      format: 'image/jpeg',
      extension: 'jpg',
    });

    // Real 62 KB photographic JPEG asset stored with a .png filename in repo assets
    const repoPhoto = await readFile(resolve(ROOT, 'apps/web/src/assets/planner/hoian.png'));
    await expect(detectAndValidateEvidenceFile(repoPhoto, 'PHOTO')).resolves.toMatchObject({
      format: 'image/jpeg',
      extension: 'jpg',
    });
  });

  it.each(['jpeg', 'png', 'webp'] as const)(
    'removes EXIF including GPS from %s',
    async (format) => {
      const tagged = await sharp(REAL_PNG)
        .withExif({
          IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '16/1 4/1 0/1' },
          IFD0: { ImageDescription: 'private GPS marker' },
        })
        .toFormat(format)
        .toBuffer();
      expect((await sharp(tagged).metadata()).exif).toBeDefined();
      expect(tagged.includes('private GPS marker')).toBe(true);
      const clean = await detectAndValidateEvidenceFile(tagged);
      expect((await sharp(clean.buffer).metadata()).exif).toBeUndefined();
      expect(clean.buffer.includes('private GPS marker')).toBe(false);
    },
  );

  it('rejects compressed RGBA PNG over 32 MiB before decoding', async () => {
    const header = Buffer.from(REAL_PNG.subarray(16, 29));
    header.writeUInt32BE(4096, 0);
    header.writeUInt32BE(2048, 4);
    header[8] = 8;
    header[9] = 6;
    const bomb = Buffer.concat([
      REAL_PNG.subarray(0, 8),
      pngChunk('IHDR', header),
      pngChunk('IDAT', deflateSync(Buffer.alloc(2048 * (4096 * 4 + 1)))),
      pngChunk('IEND', Buffer.alloc(0)),
    ]);
    expect(bomb.length).toBeLessThan(100000);
    await expect(detectAndValidateEvidenceFile(bomb)).rejects.toMatchObject({
      status: 400,
      message: expect.stringContaining('limits'),
    });
  });

  it('rejects header-only fake JPEGs, corrupt PNG/JPEG/WebP/PDF streams, PDF as PHOTO, and oversized files', async () => {
    // Header-only JPEG with SOI + APP0 + EOI but no frame (SOF) or scan (SOS)
    const headerOnlyFakeJpeg = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]),
      Buffer.alloc(6, 0),
      Buffer.from([0xff, 0xd9]),
    ]);
    await expect(detectAndValidateEvidenceFile(headerOnlyFakeJpeg, 'PHOTO')).rejects.toThrow(
      /no readable image scan|incomplete/i,
    );

    // JPEG with truncated entropy scan before EOI
    const truncatedJpeg = REAL_JPEG.subarray(0, REAL_JPEG.length - 3);
    await expect(detectAndValidateEvidenceFile(truncatedJpeg, 'PHOTO')).rejects.toThrow(
      /truncated|EOI|incomplete/i,
    );

    // PNG with single-byte corruption inside IDAT (fails CRC-32 / zlib decode)
    const corruptPng = Buffer.from(REAL_PNG);
    corruptPng[corruptPng.length - 18] ^= 0xff;
    await expect(detectAndValidateEvidenceFile(corruptPng, 'PHOTO')).rejects.toThrow(
      /CRC|decoded/i,
    );

    // PNG with valid CRC on IHDR/IEND but invalid zlib payload in IDAT
    const badZlibPng = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      pngChunk('IHDR', REAL_PNG.subarray(16, 29)),
      pngChunk('IDAT', Buffer.from([0xde, 0xad, 0xbe, 0xef])),
      pngChunk('IEND', Buffer.alloc(0)),
    ]);
    await expect(detectAndValidateEvidenceFile(badZlibPng, 'PHOTO')).rejects.toThrow(/decoded/i);

    // WebP container with mismatched RIFF length or empty VP8L bitstream
    const corruptWebp = Buffer.from(REAL_WEBP);
    corruptWebp.writeUInt32LE(999, 4);
    await expect(detectAndValidateEvidenceFile(corruptWebp, 'PHOTO')).rejects.toThrow(/RIFF/i);

    // PDF rejected when uploaded as PHOTO, and corrupt PDF rejected when uploaded as RECEIPT
    await expect(detectAndValidateEvidenceFile(REAL_PDF, 'PHOTO')).rejects.toThrow(/RECEIPT/i);
    await expect(
      detectAndValidateEvidenceFile(Buffer.from('%PDF-1.4\ntruncated', 'ascii'), 'RECEIPT'),
    ).rejects.toThrow(/corrupt|incomplete/i);

    // Empty, SVG, and >5MB files rejected
    await expect(detectAndValidateEvidenceFile(Buffer.alloc(0), 'PHOTO')).rejects.toThrow(/empty/i);
    await expect(
      detectAndValidateEvidenceFile(Buffer.from('<svg></svg>', 'utf8'), 'PHOTO'),
    ).rejects.toThrow(/JPG, PNG, or WebP/i);
    await expect(
      detectAndValidateEvidenceFile(Buffer.alloc(MAX_EVIDENCE_BYTES + 1, 0x20), 'RECEIPT'),
    ).rejects.toThrow(/5 MB/i);
  });
});

describe('ReviewsService concurrent retries with attachments (serialization regression)', () => {
  it('serializes identical concurrent submissions with an attachment and returns the same reviewId', async () => {
    const attachmentId = '11111111-1111-4111-8111-111111111111';
    const authorId = '22222222-2222-4222-8222-222222222222';
    const createdReviewId = '33333333-3333-4333-8333-333333333333';

    let advisoryLockChain = Promise.resolve();
    let storedReview: { id: string; payloadHash: string; publicationState: string } | null = null;
    let attachmentLinkedTo: string | null = null;

    const recordId = randomUUID();
    const fakeDb = {
      pool: {
        query: async () => ({
          rows: [
            {
              id: recordId,
              provider_id: 'curated:' + recordId,
              source_url: 'https://example.com/place',
            },
          ],
        }),
      },
      ormTransaction: async <T>(work: (tx: unknown) => Promise<T>): Promise<T> => {
        let releaseLock!: () => void;
        let acquired = false;
        const tx = {
          execute: async () => {
            const prev = advisoryLockChain;
            advisoryLockChain = new Promise<void>((resolveLock) => {
              releaseLock = resolveLock;
            });
            await prev;
            acquired = true;
          },
          select: (shape: Record<string, unknown>) => ({
            from: () => ({
              where: () => ({
                for: async () => {
                  // Distinguish review lookup vs attachment lookup by selected columns
                  if ('payloadHash' in shape) {
                    return storedReview ? [storedReview] : [];
                  }
                  // Simulate attachment lock pause so an unserialized peer would race
                  await new Promise((r) => setTimeout(r, 15));
                  return [
                    {
                      id: attachmentId,
                      ownerUserId: authorId,
                      discoveryRecordId: recordId,
                      uploadStatus: 'COMPLETED',
                      reviewId: attachmentLinkedTo,
                      kind: 'PHOTO',
                      detectedFormat: 'image/png',
                    },
                  ];
                },
              }),
            }),
          }),
          insert: () => ({
            values: (vals: { payloadHash: string; publicationState: string }) => ({
              returning: async () => {
                storedReview = {
                  id: createdReviewId,
                  payloadHash: vals.payloadHash,
                  publicationState: vals.publicationState,
                };
                return [{ id: createdReviewId, publicationState: vals.publicationState }];
              },
            }),
          }),
          update: () => ({
            set: (vals: { reviewId: string }) => ({
              where: () => ({
                returning: async () => {
                  if (attachmentLinkedTo !== null) return [];
                  attachmentLinkedTo = vals.reviewId;
                  return [{ id: attachmentId }];
                },
              }),
            }),
          }),
        };

        try {
          return await work(tx);
        } finally {
          if (acquired) releaseLock();
        }
      },
    } as unknown as Database;

    const service = new ReviewsService(
      fakeDb,
      new DiscoveryRecordCatalog(fakeDb),
      new PrivateEvidenceStorage(),
    );

    const principal = { id: authorId, role: 'TRAVELER' as const };
    const dto = {
      rating: 5,
      content: 'Concurrent retry with attachment',
      evidenceIds: [attachmentId],
    };

    const [res1, res2] = await Promise.all([
      service.submitReview(principal, recordId, 'same-retry-key', dto),
      service.submitReview(principal, recordId, 'same-retry-key', dto),
    ]);

    expect(res1).toEqual({
      reviewId: createdReviewId,
      submissionStatus: 'SUBMITTED',
      publicationState: 'PUBLISHED',
    });
    expect(res2).toEqual(res1);
  });
});

databaseDescribe(
  'Reviews, private evidence & public ratings HTTP integration (US017-US018)',
  () => {
    let dbHandle: Awaited<ReturnType<typeof isolatedDatabase>>;
    let app: INestApplication;
    let origin: string;
    let db: Database;
    const bridge = randomUUID(),
      hoiAn = randomUUID(),
      baNa = randomUUID();
    let source: PgPublicReviewSource;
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
    const originalPolicy = process.env.REVIEW_PUBLICATION_POLICY;

    const authHeaders = (token: string, extra: Record<string, string> = {}) => ({
      Cookie: `vivu.sid=${token}`,
      Origin: 'http://127.0.0.1:5173',
      'X-Vivu-Request': '1',
      ...extra,
    });

    beforeAll(async () => {
      process.env.AUTH_SECRET = 'reviews-integration-test-secret-longer-than-32-chars';
      process.env.APP_ORIGIN = 'http://127.0.0.1:5173';
      delete process.env.REVIEW_PUBLICATION_POLICY;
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
        imports: [
          ModerationModule.register({ listing: PgListingStore, review: PgReviewStore }),
          ReviewSummaryModule.register(PgPublicReviewSource),
        ],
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
          ReviewsRequestGuard,
          { provide: RateLimiter, useValue: { check: async () => undefined } },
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
      })
        .overrideProvider(Database)
        .useValue({
          pool: db.pool,
          orm: db.orm,
          transaction: db.transaction.bind(db),
          ormTransaction: db.ormTransaction.bind(db),
        })
        .overrideProvider(SessionService)
        .useValue({
          current: async (token?: string) => {
            if (token === tokenA) return { id: travelerAId, role: 'TRAVELER' };
            if (token === tokenB) return { id: travelerBId, role: 'TRAVELER' };
            if (token === tokenAdmin) return { id: adminId, role: 'ADMIN' };
            throw unauthorized();
          },
        })
        .overrideProvider(REVIEW_SUMMARY_MODEL)
        .useValue({
          generate: async (items: Array<{ id: string; content: string }>) => ({
            overview: [
              {
                aspect: 'SERVICE',
                polarity: 'POSITIVE',
                text: 'Clean place with friendly staff.',
                evidence: [{ reviewId: items[0].id, quote: items[0].content }],
              },
            ],
            pros: [],
            cons: [],
            notableDetails: [],
          }),
          supports: async (claims: unknown[]) => claims.map(() => true),
        })
        .compile();

      app = module.createNestApplication({ logger: false, bodyParser: false });
      configureApp(app);
      await app.listen(0, '127.0.0.1');
      origin = await app.getUrl();
      source = new PgPublicReviewSource(db);
      for (const id of [bridge, hoiAn, baNa]) {
        await db.orm.insert(discoveryRecords).values({
          id,
          providerId: 'curated:' + id,
          name: 'Test place',
          kind: 'RESTAURANT',
          region: 'Da Nang',
          address: 'Test address',
          lat: 16,
          lng: 108,
          categories: ['cafe'],
          sourceUrl: 'https://example.com/' + id,
          fetchedAt: new Date(),
          eligible: true,
          searchText: 'test place',
        });
      }
    });

    beforeEach(async () => {
      delete process.env.REVIEW_PUBLICATION_POLICY;
      await db.orm.delete(reviewAttachments);
      await db.orm.delete(reviews);
    });

    afterEach(() => {
      if (originalPolicy === undefined) delete process.env.REVIEW_PUBLICATION_POLICY;
      else process.env.REVIEW_PUBLICATION_POLICY = originalPolicy;
    });

    afterAll(async () => {
      await app?.close();
      await dbHandle?.close();
      if (evidenceDir)
        await rm(evidenceDir, { recursive: true, force: true }).catch(() => undefined);
      if (originalSecret === undefined) delete process.env.AUTH_SECRET;
      else process.env.AUTH_SECRET = originalSecret;
      if (originalOrigin === undefined) delete process.env.APP_ORIGIN;
      else process.env.APP_ORIGIN = originalOrigin;
      if (originalEvidenceDir === undefined) delete process.env.REVIEW_EVIDENCE_DIR;
      else process.env.REVIEW_EVIDENCE_DIR = originalEvidenceDir;
      if (originalPolicy === undefined) delete process.env.REVIEW_PUBLICATION_POLICY;
      else process.env.REVIEW_PUBLICATION_POLICY = originalPolicy;
    });

    it('enforces publication state and public photo constraints in PostgreSQL', async () => {
      await expect(
        db.pool.query(
          "insert into reviews(discovery_record_id,author_user_id,rating,content,publication_state) values($1,$2,4,'test','INVALID')",
          [bridge, travelerAId],
        ),
      ).rejects.toMatchObject({ constraint: 'reviews_publication_state_check' });
      for (const format of [null, 'application/pdf']) {
        await expect(
          db.pool.query(
            "insert into review_attachments(owner_user_id,discovery_record_id,kind,private_storage_reference,detected_format,size_bytes,is_public) values($1,$2,'PHOTO','fixture',$3,1,true)",
            [travelerAId, bridge, format],
          ),
        ).rejects.toMatchObject({ constraint: 'review_attachments_public_photo_check' });
      }
    });

    it('returns empty state with count 0 and null averageRating when no eligible reviews exist (US018)', async () => {
      const response = await fetch(`${origin}/api/discovery/${bridge}/reviews`);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        reviews: [],
        count: 0,
        averageRating: null,
      });
    });

    it('submits valid reviews without evidence or omitted/empty evidenceIds and aggregates ratings (US017-AC01, US017-AC02, US018-AC01, US018-AC02)', async () => {
      const first = await fetch(`${origin}/api/discovery/${bridge}/reviews`, {
        method: 'POST',
        headers: authHeaders(tokenA, {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'key-no-evidence',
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

      const second = await fetch(`${origin}/api/discovery/${bridge}/reviews`, {
        method: 'POST',
        headers: authHeaders(tokenB, {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'key-empty-evidence',
        }),
        body: JSON.stringify({
          rating: 5,
          content: 'Spectacular weekend fire show!',
          evidenceIds: [],
        }),
      });
      expect(second.status).toBe(201);

      const listRes = await fetch(`${origin}/api/discovery/${bridge}/reviews`);
      expect(listRes.status).toBe(200);
      const page = await listRes.json();
      expect(page.count).toBe(2);
      expect(page.averageRating).toBe(4.5);
      expect(page.reviews).toHaveLength(2);
      for (const item of page.reviews) {
        expect(Object.keys(item).sort()).toEqual(['content', 'id', 'rating', 'submittedAt']);
      }
    });

    it('rejects unauthenticated requests, invalid ratings, empty body, and invalid discovery records (US017-AC05, US017-AC10)', async () => {
      const unauth = await fetch(`${origin}/api/discovery/${bridge}/reviews`, {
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
        const badRatingRes = await fetch(`${origin}/api/discovery/${bridge}/reviews`, {
          method: 'POST',
          headers: authHeaders(tokenA, {
            'Content-Type': 'application/json',
            'Idempotency-Key': `bad-rating-${String(badRating)}`,
          }),
          body: JSON.stringify({ rating: badRating, content: 'Valid text' }),
        });
        expect(badRatingRes.status).toBe(400);
      }

      const emptyBodyRes = await fetch(`${origin}/api/discovery/${bridge}/reviews`, {
        method: 'POST',
        headers: authHeaders(tokenA, {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'empty-body-key',
        }),
        body: JSON.stringify({ rating: 4, content: '    ' }),
      });
      expect(emptyBodyRes.status).toBe(400);

      const invalidRecordRes = await fetch(`${origin}/api/discovery/dragon-bridge/reviews`, {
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

    it('handles concurrent idempotent retries WITH attachments and returns the exact same reviewId (US017-AC06)', async () => {
      // Upload a real decodable PNG evidence attachment first
      const photoForm = new FormData();
      photoForm.append('kind', 'PHOTO');
      photoForm.append('file', new Blob([REAL_PNG], { type: 'image/png' }), 'visit.png');
      const uploadedRes = await fetch(`${origin}/api/discovery/${hoiAn}/review-evidence`, {
        method: 'POST',
        headers: authHeaders(tokenA),
        body: photoForm,
      });
      expect(uploadedRes.status).toBe(201);
      const { evidenceId } = await uploadedRes.json();

      const key = 'concurrent-attachment-key';
      const payload = JSON.stringify({
        rating: 5,
        content: 'Concurrent retry with private attachment.',
        evidenceIds: [evidenceId],
      });

      const [r1, r2, r3] = await Promise.all([
        fetch(`${origin}/api/discovery/${hoiAn}/reviews`, {
          method: 'POST',
          headers: authHeaders(tokenA, {
            'Content-Type': 'application/json',
            'Idempotency-Key': key,
          }),
          body: payload,
        }),
        fetch(`${origin}/api/discovery/${hoiAn}/reviews`, {
          method: 'POST',
          headers: authHeaders(tokenA, {
            'Content-Type': 'application/json',
            'Idempotency-Key': key,
          }),
          body: payload,
        }),
        fetch(`${origin}/api/discovery/${hoiAn}/reviews`, {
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
      expect(r3.status).toBe(201);
      const body1 = await r1.json();
      const body2 = await r2.json();
      const body3 = await r3.json();
      expect(body1.reviewId).toBe(body2.reviewId);
      expect(body2.reviewId).toBe(body3.reviewId);

      // Reusing the same key with a changed payload returns 409 Conflict
      const conflict = await fetch(`${origin}/api/discovery/${hoiAn}/reviews`, {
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

      // Attempting to reuse the already-linked attachment on a DIFFERENT submission key fails with 400
      const duplicateUse = await fetch(`${origin}/api/discovery/${hoiAn}/reviews`, {
        method: 'POST',
        headers: authHeaders(tokenA, {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'different-submission-key',
        }),
        body: JSON.stringify({
          rating: 5,
          content: 'Second review trying to reuse same attachment.',
          evidenceIds: [evidenceId],
        }),
      });
      expect(duplicateUse.status).toBe(400);

      const stored = await db.orm.select().from(reviews);
      expect(stored).toHaveLength(1);
    });

    it('keeps RECEIPT and PHOTO evidence strictly private after submission and applies publication policy separately (US017-AC03..08, US018-AC04)', async () => {
      // Corrupt upload rejected, then valid uploads for RECEIPT (PDF) and PHOTO (JPEG) succeed
      const corruptForm = new FormData();
      corruptForm.append('kind', 'PHOTO');
      corruptForm.append(
        'file',
        new Blob([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xd9])], {
          type: 'image/jpeg',
        }),
        'fake.jpg',
      );
      const corruptUpload = await fetch(`${origin}/api/discovery/${bridge}/review-evidence`, {
        method: 'POST',
        headers: authHeaders(tokenA),
        body: corruptForm,
      });
      expect(corruptUpload.status).toBe(400);

      // Valid private RECEIPT (PDF) upload
      const receiptForm = new FormData();
      receiptForm.append('kind', 'RECEIPT');
      receiptForm.append('file', new Blob([REAL_PDF], { type: 'application/pdf' }), 'invoice.pdf');
      const receiptUpload = await fetch(`${origin}/api/discovery/${bridge}/review-evidence`, {
        method: 'POST',
        headers: authHeaders(tokenA),
        body: receiptForm,
      });
      expect(receiptUpload.status).toBe(201);
      const { evidenceId: receiptId, uploadStatus: receiptStatus } = await receiptUpload.json();
      expect(receiptStatus).toBe('COMPLETE');

      // Valid private PHOTO (real baseline JPEG) upload
      const photoForm = new FormData();
      photoForm.append('kind', 'PHOTO');
      photoForm.append('file', new Blob([REAL_JPEG], { type: 'image/jpeg' }), 'bridge.jpg');
      const photoUpload = await fetch(`${origin}/api/discovery/${bridge}/review-evidence`, {
        method: 'POST',
        headers: authHeaders(tokenA),
        body: photoForm,
      });
      expect(photoUpload.status).toBe(201);
      const { evidenceId: photoId } = await photoUpload.json();

      // Traveler B cannot attach Traveler A's evidence
      const foreignAttach = await fetch(`${origin}/api/discovery/${bridge}/reviews`, {
        method: 'POST',
        headers: authHeaders(tokenB, {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'foreign-evidence-key',
        }),
        body: JSON.stringify({
          rating: 5,
          content: 'Trying to steal attachment',
          evidenceIds: [photoId],
        }),
      });
      expect(foreignAttach.status).toBe(400);

      // Traveler A cannot attach dragon-bridge evidence to hoi-an
      const wrongRecordAttach = await fetch(`${origin}/api/discovery/${hoiAn}/reviews`, {
        method: 'POST',
        headers: authHeaders(tokenA, {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'wrong-record-evidence-key',
        }),
        body: JSON.stringify({
          rating: 5,
          content: 'Wrong record attachment',
          evidenceIds: [receiptId],
        }),
      });
      expect(wrongRecordAttach.status).toBe(400);

      // Unfinished evidence cannot be attached
      const [unfinished] = await db.orm
        .insert(reviewAttachments)
        .values({
          ownerUserId: travelerAId,
          discoveryRecordId: bridge,
          kind: 'PHOTO',
          privateStorageReference: `ev_${randomUUID()}.jpg`,
          detectedFormat: 'image/jpeg',
          sizeBytes: 100,
          uploadStatus: 'UPLOADING',
        })
        .returning({ id: reviewAttachments.id });

      const unfinishedAttach = await fetch(`${origin}/api/discovery/${bridge}/reviews`, {
        method: 'POST',
        headers: authHeaders(tokenA, {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'unfinished-evidence-key',
        }),
        body: JSON.stringify({
          rating: 5,
          content: 'Unfinished upload attempt',
          evidenceIds: [unfinished.id],
        }),
      });
      expect(unfinishedAttach.status).toBe(400);

      // Traveler A submits review with BOTH private photo and private receipt
      const submitWithEvidence = await fetch(`${origin}/api/discovery/${bridge}/reviews`, {
        method: 'POST',
        headers: authHeaders(tokenA, {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'valid-evidence-review',
        }),
        body: JSON.stringify({
          rating: 5,
          content: 'Lovely night show with private receipt and photo.',
          evidenceIds: [receiptId, photoId],
        }),
      });
      expect(submitWithEvidence.status).toBe(201);
      const { reviewId } = await submitWithEvidence.json();

      // Public read exposes ONLY id, rating, content, submittedAt — NEVER photos, evidenceIds, storage paths, or verified badge
      const publicRes = await fetch(`${origin}/api/discovery/${bridge}/reviews`);
      const publicText = await publicRes.text();
      expect(publicText).not.toContain(receiptId);
      expect(publicText).not.toContain(photoId);
      expect(publicText).not.toContain('photos');
      expect(publicText).not.toContain('privateStorageReference');
      expect(publicText).not.toContain('ev_');
      expect(publicText).not.toContain('verified');
      const publicJson = JSON.parse(publicText);
      expect(publicJson.count).toBe(1);
      expect(publicJson.averageRating).toBe(5);
      expect(Object.keys(publicJson.reviews[0]).sort()).toEqual([
        'content',
        'id',
        'rating',
        'submittedAt',
      ]);

      // Unauthenticated users CANNOT download attached photos or receipts (401), and public attachment route is 404
      for (const id of [photoId, receiptId]) {
        const unauthDownload = await fetch(
          `${origin}/api/discovery/${bridge}/review-evidence/${id}`,
        );
        expect(unauthDownload.status).toBe(401);

        const foreignDownload = await fetch(
          `${origin}/api/discovery/${bridge}/review-evidence/${id}`,
          { headers: { Cookie: `vivu.sid=${tokenB}` } },
        );
        expect(foreignDownload.status).toBe(404);

        const publicPhotoRoute = await fetch(
          `${origin}/api/discovery/${bridge}/reviews/${reviewId}/attachments/${id}`,
        );
        expect(publicPhotoRoute.status).toBe(404);
      }

      // Author IS permitted to read private evidence; other users including ADMIN are denied (US017-AC08, US027-AC03)
      const ownerPhotoRead = await fetch(
        `${origin}/api/discovery/${bridge}/review-evidence/${photoId}`,
        { headers: { Cookie: `vivu.sid=${tokenA}` } },
      );
      expect(ownerPhotoRead.status).toBe(200);
      expect(ownerPhotoRead.headers.get('content-type')).toBe('image/jpeg');

      const adminReceiptRead = await fetch(
        `${origin}/api/discovery/${bridge}/review-evidence/${receiptId}`,
        { headers: { Cookie: `vivu.sid=${tokenAdmin}` } },
      );
      expect(adminReceiptRead.status).toBe(404);

      // Separate publication policy: when configured to SUBMITTED, new submissions stay nonpublic
      process.env.REVIEW_PUBLICATION_POLICY = 'SUBMITTED';
      const pendingRes = await fetch(`${origin}/api/discovery/${bridge}/reviews`, {
        method: 'POST',
        headers: authHeaders(tokenB, {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'policy-submitted-key',
        }),
        body: JSON.stringify({
          rating: 1,
          content: 'Held pending publication policy.',
        }),
      });
      expect(pendingRes.status).toBe(201);
      expect(await pendingRes.json()).toMatchObject({
        submissionStatus: 'SUBMITTED',
        publicationState: 'SUBMITTED',
      });
      const afterPending = await (await fetch(`${origin}/api/discovery/${bridge}/reviews`)).json();
      expect(afterPending.count).toBe(1);
      expect(afterPending.averageRating).toBe(5);

      // Summary snapshot includes submittedAt dates and excludes private files & nonpublic reviews
      const summaryInputs = await source.load(bridge);
      expect(summaryInputs?.reviews).toHaveLength(1);
      expect(summaryInputs?.reviews[0].submittedAt).toBeTruthy();
      expect(JSON.stringify(summaryInputs)).not.toContain(photoId);
      expect(JSON.stringify(summaryInputs)).not.toContain(receiptId);
    });

    it('coordinates versioned hide/restore moderation (WBS 3.9), removal, and unavailable records (US018-AC03, US018-AC05)', async () => {
      const r1 = await (
        await fetch(`${origin}/api/discovery/${baNa}/reviews`, {
          method: 'POST',
          headers: authHeaders(tokenA, {
            'Content-Type': 'application/json',
            'Idempotency-Key': 'mod-key-1',
          }),
          body: JSON.stringify({ rating: 4, content: 'Amazing bridge in the clouds.' }),
        })
      ).json();

      const r2 = await (
        await fetch(`${origin}/api/discovery/${baNa}/reviews`, {
          method: 'POST',
          headers: authHeaders(tokenB, {
            'Content-Type': 'application/json',
            'Idempotency-Key': 'mod-key-2',
          }),
          body: JSON.stringify({ rating: 5, content: 'Crowded in the afternoon.' }),
        })
      ).json();

      await db.orm.insert(reviews).values([
        {
          discoveryRecordId: baNa,
          authorUserId: travelerAId,
          rating: 1,
          content: 'Submitted nonpublic fixture',
          publicationState: 'SUBMITTED',
        },
        {
          discoveryRecordId: baNa,
          authorUserId: travelerBId,
          rating: 1,
          content: 'Rejected fixture',
          publicationState: 'REJECTED',
        },
      ]);

      const initial = await (await fetch(`${origin}/api/discovery/${baNa}/reviews`)).json();
      expect(initial.count).toBe(2);
      expect(initial.averageRating).toBe(4.5);

      // Non-admin cannot moderate via ModerationModule (#68)
      const nonAdminHide = await fetch(`${origin}/api/admin/reviews/${r2.reviewId}/moderation`, {
        method: 'POST',
        headers: authHeaders(tokenA, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          action: 'HIDE',
          expectedVersion: 1,
          reason: 'Not admin',
        }),
      });
      expect(nonAdminHide.status).toBe(403);

      // Stale expectedVersion rejected with 409
      const staleHide = await fetch(`${origin}/api/admin/reviews/${r2.reviewId}/moderation`, {
        method: 'POST',
        headers: authHeaders(tokenAdmin, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          action: 'HIDE',
          expectedVersion: 99,
          reason: 'Stale check',
        }),
      });
      expect(staleHide.status).toBe(409);

      // Admin hides r2 via ModerationModule (v1 -> v2): public average becomes 4, count becomes 1
      const beforeHideSummary = await source.load(baNa);
      const hiddenRes = await fetch(`${origin}/api/admin/reviews/${r2.reviewId}/moderation`, {
        method: 'POST',
        headers: authHeaders(tokenAdmin, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          action: 'HIDE',
          expectedVersion: 1,
          reason: 'Policy moderation check',
        }),
      });
      expect(hiddenRes.status).toBe(200);
      expect(await hiddenRes.json()).toMatchObject({
        targetId: r2.reviewId,
        version: 2,
        audit: { resultingState: 'HIDDEN' },
      });

      const afterHide = await (await fetch(`${origin}/api/discovery/${baNa}/reviews`)).json();
      expect(afterHide.count).toBe(1);
      expect(afterHide.averageRating).toBe(4);
      const afterHideSummary = await source.load(baNa);
      expect(afterHideSummary?.version).not.toEqual(beforeHideSummary?.version);

      // Admin restores r2 (v2 -> v3): public average returns to 4.5, count returns to 2
      const restoredRes = await fetch(`${origin}/api/admin/reviews/${r2.reviewId}/moderation`, {
        method: 'POST',
        headers: authHeaders(tokenAdmin, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          action: 'RESTORE',
          expectedVersion: 2,
          reason: 'Appeal approved',
        }),
      });
      expect(restoredRes.status).toBe(200);
      expect(await restoredRes.json()).toMatchObject({
        targetId: r2.reviewId,
        version: 3,
        audit: { resultingState: 'VISIBLE' },
      });

      const afterRestore = await (await fetch(`${origin}/api/discovery/${baNa}/reviews`)).json();
      expect((await source.load(baNa))?.version).not.toEqual(afterHideSummary?.version);
      expect(afterRestore.count).toBe(2);
      expect(afterRestore.averageRating).toBe(4.5);

      // Simulate an already removed row without introducing a deletion endpoint.
      await db.orm
        .update(reviews)
        .set({ publicationState: 'REMOVED' })
        .where(eq(reviews.id, r1.reviewId));
      const afterRemove = await (await fetch(`${origin}/api/discovery/${baNa}/reviews`)).json();
      expect(afterRemove.count).toBe(1);
      expect(afterRemove.averageRating).toBe(5);

      const finalHideRes = await fetch(`${origin}/api/admin/reviews/${r2.reviewId}/moderation`, {
        method: 'POST',
        headers: authHeaders(tokenAdmin, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          action: 'HIDE',
          expectedVersion: 3,
          reason: 'Hide final review',
        }),
      });
      expect(finalHideRes.status).toBe(200);
      const afterAllHidden = await (await fetch(`${origin}/api/discovery/${baNa}/reviews`)).json();
      expect(afterAllHidden).toEqual({ reviews: [], count: 0, averageRating: null });

      const [removedRow] = await db.orm
        .select({ publicationState: reviews.publicationState })
        .from(reviews)
        .where(eq(reviews.id, r1.reviewId));
      expect(removedRow.publicationState).toBe('REMOVED');

      await db.orm
        .update(discoveryRecords)
        .set({ eligible: false })
        .where(eq(discoveryRecords.id, baNa));
      const unavailableRes = await fetch(`${origin}/api/discovery/${baNa}/reviews`);
      expect(unavailableRes.status).toBe(404);
    });

    it('allows consented PHOTO images in publicEvidenceIds, rejects RECEIPT/PDF, and returns 404 when hidden', async () => {
      const upload = async (
        kind: 'PHOTO' | 'RECEIPT',
        buffer: Buffer,
        mime: string,
        name: string,
      ) => {
        const form = new FormData();
        form.append('kind', kind);
        form.append('file', new Blob([buffer], { type: mime }), name);
        const res = await fetch(`${origin}/api/discovery/${hoiAn}/review-evidence`, {
          method: 'POST',
          headers: authHeaders(tokenA),
          body: form,
        });
        expect(res.status).toBe(201);
        return (await res.json()).evidenceId as string;
      };

      const receiptPdfId = await upload('RECEIPT', REAL_PDF, 'application/pdf', 'invoice.pdf');
      const tagged = Buffer.concat([
        REAL_PNG.subarray(0, 33),
        pngChunk('tEXt', Buffer.from('Comment\0EXIF GPS secret')),
        REAL_PNG.subarray(33),
      ]);
      const photoId = await upload('PHOTO', tagged, 'image/png', 'view.png');
      const privatePhotoId = await upload('PHOTO', REAL_PNG, 'image/png', 'private.png');

      // RECEIPT/PDF strictly rejected from publicEvidenceIds
      const badConsent = await fetch(`${origin}/api/discovery/${hoiAn}/reviews`, {
        method: 'POST',
        headers: authHeaders(tokenA, {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'public-receipt-rejected',
        }),
        body: JSON.stringify({
          rating: 5,
          content: 'Attempt to publish receipt PDF.',
          evidenceIds: [receiptPdfId],
          publicEvidenceIds: [receiptPdfId],
        }),
      });
      expect(badConsent.status).toBe(400);
      expect(await badConsent.json()).toMatchObject({ code: 'PUBLIC_ATTACHMENT_NOT_ALLOWED' });

      // PHOTO consented is public; privatePhotoId stays private
      const okRes = await fetch(`${origin}/api/discovery/${hoiAn}/reviews`, {
        method: 'POST',
        headers: authHeaders(tokenA, {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'public-photo-ok',
        }),
        body: JSON.stringify({
          rating: 5,
          content: 'Lantern street with public photo.',
          evidenceIds: [photoId, privatePhotoId],
          publicEvidenceIds: [photoId],
        }),
      });
      expect(okRes.status).toBe(201);
      const { reviewId } = await okRes.json();

      const page = await (await fetch(`${origin}/api/discovery/${hoiAn}/reviews`)).json();
      expect(page.reviews[0].attachments).toHaveLength(1);
      expect(page.reviews[0].attachments[0]).toMatchObject({
        id: photoId,
        kind: 'PHOTO',
        contentType: 'image/png',
      });

      // Public consented photo returns 200; non-consented photo returns 404
      const pubPhotoRes = await fetch(
        `${origin}/api/discovery/${hoiAn}/reviews/${reviewId}/attachments/${photoId}`,
      );
      expect(pubPhotoRes.status).toBe(200);
      expect(Buffer.from(await pubPhotoRes.arrayBuffer()).includes('EXIF GPS secret')).toBe(false);
      expect(pubPhotoRes.headers.get('content-type')).toContain('image/png');

      const privPhotoRes = await fetch(
        `${origin}/api/discovery/${hoiAn}/reviews/${reviewId}/attachments/${privatePhotoId}`,
      );
      expect(privPhotoRes.status).toBe(404);

      // Once review is hidden via ModerationModule (#68), public attachment route returns 404
      const hideRes = await fetch(`${origin}/api/admin/reviews/${reviewId}/moderation`, {
        method: 'POST',
        headers: authHeaders(tokenAdmin, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          action: 'HIDE',
          expectedVersion: 1,
          reason: 'Hide review with public photo',
        }),
      });
      expect(hideRes.status).toBe(200);
      const hiddenPhotoRes = await fetch(
        `${origin}/api/discovery/${hoiAn}/reviews/${reviewId}/attachments/${photoId}`,
      );
      expect(hiddenPhotoRes.status).toBe(404);
    });

    it('cross-PR flow: POST review on discovery_records UUID -> GET review-summary -> admin HIDE updates both', async () => {
      const recordId = randomUUID();
      await db.orm.insert(discoveryRecords).values({
        id: recordId,
        providerId: `curated:${recordId}`,
        name: 'Cross-PR Test Cafe',
        kind: 'RESTAURANT',
        region: 'Đà Nẵng',
        address: '123 Test St, Đà Nẵng',
        lat: 16.06,
        lng: 108.22,
        categories: ['cafe'],
        sourceUrl: 'https://example.com/cross-pr-cafe',
        fetchedAt: new Date(),
        eligible: true,
        searchText: 'cross pr test cafe da nang',
      });

      const createdRes = await fetch(`${origin}/api/discovery/${recordId}/reviews`, {
        method: 'POST',
        headers: authHeaders(tokenA, {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'cross-pr-submit-1',
        }),
        body: JSON.stringify({ rating: 5, content: 'Clean place with friendly staff.' }),
      });
      expect(createdRes.status).toBe(201);
      const { reviewId } = await createdRes.json();

      const summaryBefore = await fetch(`${origin}/api/v1/discovery/${recordId}/review-summary`, {
        headers: { Cookie: `vivu.sid=${tokenA}` },
      });
      expect(summaryBefore.status).toBe(200);
      expect(await summaryBefore.json()).toMatchObject({ status: 'AVAILABLE' });

      const hideRes = await fetch(`${origin}/api/admin/reviews/${reviewId}/moderation`, {
        method: 'POST',
        headers: authHeaders(tokenAdmin, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          action: 'HIDE',
          expectedVersion: 1,
          reason: 'Cross-PR moderation hide',
        }),
      });
      expect(hideRes.status).toBe(200);

      const listAfter = await (await fetch(`${origin}/api/discovery/${recordId}/reviews`)).json();
      expect(listAfter).toEqual({ reviews: [], count: 0, averageRating: null });

      const summaryAfter = await fetch(`${origin}/api/v1/discovery/${recordId}/review-summary`, {
        headers: { Cookie: `vivu.sid=${tokenA}` },
      });
      expect(summaryAfter.status).toBe(200);
      expect(await summaryAfter.json()).toMatchObject({ status: 'NO_REVIEWS' });
    });
  },
);
