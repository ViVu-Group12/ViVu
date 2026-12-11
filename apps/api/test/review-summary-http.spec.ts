import { afterAll, beforeAll, expect, jest, test } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ReviewSummaryModule } from '../src/review-summary/review-summary.module.js';
import {
  REVIEW_SUMMARY_MODEL,
  type PublicReviewSource,
  type ReviewSummaryModel,
} from '../src/review-summary/review-summary.service.js';

class FixtureSource implements PublicReviewSource {
  async load(recordId: string) {
    if (recordId === 'empty') return { version: '1', reviews: [] };
    if (recordId !== 'available') return null;
    return {
      version: '1',
      reviews: [{ id: 'review-1', content: 'The staff were helpful.', submittedAt: null }],
    };
  }
}

const generate = jest.fn<ReviewSummaryModel['generate']>();
let app: INestApplication;
let url: string;

beforeAll(async () => {
  const module = await Test.createTestingModule({
    imports: [ReviewSummaryModule.register(FixtureSource)],
  })
    .overrideProvider(REVIEW_SUMMARY_MODEL)
    .useValue({ generate })
    .compile();
  app = module.createNestApplication({ logger: false });
  app.setGlobalPrefix('api');
  await app.listen(0, '127.0.0.1');
  url = (await app.getUrl()) + '/api/v1/discovery/';
});

afterAll(async () => {
  await app?.close();
});

test('serves source-cited output for a public record', async () => {
  generate.mockResolvedValue({
    overview: [
      {
        aspect: 'SERVICE',
        polarity: 'POSITIVE',
        evidence: [{ reviewId: 'review-1', quote: 'The staff were helpful.' }],
      },
    ],
    pros: [],
    cons: [],
    notableDetails: [],
  });
  const response = await fetch(url + 'available/review-summary');
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    status: 'AVAILABLE',
    overview: [
      {
        sourceReviewIds: ['review-1'],
        sourceReferences: [
          { reviewId: 'review-1', excerpt: 'The staff were helpful.', reviewDate: null },
        ],
      },
    ],
  });
});

test('reports an empty set and hides unavailable records', async () => {
  const empty = await fetch(url + 'empty/review-summary');
  expect(empty.status).toBe(200);
  expect(await empty.json()).toMatchObject({ status: 'NO_REVIEWS' });
  expect((await fetch(url + 'hidden/review-summary')).status).toBe(404);
});

test('reports unavailable when the model backend rejects generation', async () => {
  generate.mockRejectedValueOnce(new Error('provider unavailable'));
  const module = await Test.createTestingModule({
    imports: [ReviewSummaryModule.register(FixtureSource)],
  })
    .overrideProvider(REVIEW_SUMMARY_MODEL)
    .useValue({ generate })
    .compile();
  const server = module.createNestApplication({ logger: false });
  try {
    await server.listen(0, '127.0.0.1');
    const response = await fetch(
      (await server.getUrl()) + '/v1/discovery/available/review-summary',
    );
    expect(response.status).toBe(503);
  } finally {
    await server.close();
  }
});
