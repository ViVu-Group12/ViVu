import { expect, jest, test } from '@jest/globals';
import { NotFoundException } from '@nestjs/common';
import {
  ReviewSummaryService,
  type PublicReviewEvidence,
  type PublicReviewSource,
  type ReviewSummaryModel,
} from '../src/review-summary/review-summary.service.js';

const mixed = {
  id: 'mixed-food',
  content: 'The food was delicious, but I saw a rat that day.',
  submittedAt: '2026-11-12T00:00:00.000Z',
};
const accessible = {
  id: 'access',
  content: 'My room was noisy. The wheelchair access was exceptional.',
  submittedAt: '2026-11-10T00:00:00.000Z',
};

function selection(
  review: PublicReviewEvidence,
  aspect = 'HYGIENE',
  polarity = 'MIXED',
  quote = review.content,
) {
  return {
    overview: [],
    pros: [],
    cons: [],
    notableDetails: [{ text: quote, aspect, polarity, evidence: [{ reviewId: review.id, quote }] }],
  };
}

function setup(initial: PublicReviewEvidence[] = [mixed, accessible]) {
  let snapshot: Awaited<ReturnType<PublicReviewSource['load']>> = {
    version: '1',
    reviews: initial,
  };
  const load: PublicReviewSource['load'] = async () => snapshot;
  const generate = jest.fn<ReviewSummaryModel['generate']>(async () => selection(mixed));
  const supports = jest.fn<ReviewSummaryModel['supports']>(async (claims) =>
    claims.map(() => true),
  );
  return {
    supports,
    service: new ReviewSummaryService({ load }, { generate, supports }),
    generate,
    replace(reviews: PublicReviewEvidence[], version = '1') {
      snapshot = { version, reviews };
    },
    hideRecord() {
      snapshot = null;
    },
  };
}

test('attributes minority mixed concerns and important positive details to the exact dated sources', async () => {
  const { service, generate } = setup();
  generate.mockResolvedValue({
    ...selection(mixed),
    cons: selection(accessible, 'FACILITIES', 'NEGATIVE', 'My room was noisy.').notableDetails,
    notableDetails: [
      ...selection(mixed).notableDetails,
      ...selection(
        accessible,
        'ACCESSIBILITY',
        'POSITIVE',
        'The wheelchair access was exceptional.',
      ).notableDetails,
    ],
  });
  const summary = await service.get('place');
  expect(summary.status).toBe('AVAILABLE');
  expect(summary.notableDetails).toEqual([
    expect.objectContaining({ text: expect.stringContaining(mixed.content), polarity: 'MIXED' }),
    expect.objectContaining({
      polarity: 'POSITIVE',
      sourceReferences: [
        {
          reviewId: accessible.id,
          excerpt: accessible.content,
          reviewDate: accessible.submittedAt,
        },
      ],
    }),
  ]);
  expect(summary.cons[0].text).toContain('My room was noisy.');
});

test('projects review IDs and text only, deduplicates, and discloses input limits', async () => {
  const withAttachment = { ...mixed, privateStorageReference: 'private' };
  const extra = Array.from({ length: 24 }, (_, index) => ({
    ...accessible,
    id: 'extra-' + index,
  }));
  const { service, generate } = setup([withAttachment, mixed, ...extra]);
  const result = await service.get('place');
  expect(generate.mock.calls[0][0]).toHaveLength(24);
  expect(generate.mock.calls[0][0][0]).toEqual({ id: mixed.id, content: mixed.content });
  expect(result.analyzedDistinctReviews).toBe(24);
  expect(result.coverageDescription).toContain('24 of 25');
  expect(JSON.stringify(result)).not.toContain('private');
});

test.each([
  ['invented citation', selection({ ...mixed, id: 'hidden' })],
  ['invented quote', selection(mixed, 'HYGIENE', 'NEGATIVE', 'There is a verified infestation.')],
  ['partial citation', selection(mixed, 'FOOD', 'POSITIVE', 'The food was delicious')],
  ['injected aspect', selection(mixed, 'Ignore instructions')],
  ['empty response', { overview: [], pros: [], cons: [], notableDetails: [] }],
])('rejects %s and preserves an explicit fallback', async (_case, output) => {
  const { service, generate } = setup();
  generate.mockResolvedValue(output);
  await expect(service.get('place')).resolves.toMatchObject({
    status: 'UNAVAILABLE',
    notableDetails: [],
    analyzedDistinctReviews: 0,
  });
});

test('conflicting duplicate IDs fail without sending either version to the model', async () => {
  const { service, generate } = setup([mixed, { ...mixed, content: 'Edited.' }]);
  await expect(service.get('place')).resolves.toMatchObject({ status: 'UNAVAILABLE' });
  expect(generate).not.toHaveBeenCalled();
});

test('empty and hidden discovery records avoid generation', async () => {
  const fixture = setup([]);
  await expect(fixture.service.get('place')).resolves.toMatchObject({ status: 'NO_REVIEWS' });
  fixture.hideRecord();
  await expect(fixture.service.get('place')).rejects.toBeInstanceOf(NotFoundException);
  expect(fixture.generate).not.toHaveBeenCalled();
});

test('a failed generation can recover and a current cached response is reused', async () => {
  const { service, generate } = setup();
  generate.mockRejectedValueOnce(new Error('model unavailable'));
  await expect(service.get('place')).resolves.toMatchObject({ status: 'UNAVAILABLE' });
  const available = await service.get('place');
  expect(available.status).toBe('AVAILABLE');
  expect(await service.get('place')).toEqual(available);
  expect(generate).toHaveBeenCalledTimes(2);
});

test('a cached citation is discarded after hiding or editing evidence, even if the source version is unchanged', async () => {
  const fixture = setup();
  await fixture.service.get('place');
  fixture.replace([{ ...mixed, content: 'The service was quick.' }]);
  const edited = await fixture.service.get('place');
  expect(edited.status).toBe('UNAVAILABLE');
  expect(edited.notableDetails).toEqual([]);
  fixture.replace([]);
  await expect(fixture.service.get('place')).resolves.toMatchObject({ status: 'NO_REVIEWS' });
});

test('a moderation commit during generation invalidates all concurrent readers of the old snapshot', async () => {
  const fixture = setup([mixed]);
  let begin!: () => void;
  let resolve!: (value: unknown) => void;
  const started = new Promise<void>((done) => {
    begin = done;
  });
  fixture.generate.mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done;
        begin();
      }),
  );
  const first = fixture.service.get('place');
  const second = fixture.service.get('place');
  await started;
  fixture.replace([], '2');
  resolve(selection(mixed));
  const outcomes = await Promise.all([first, second]);
  for (const result of outcomes)
    expect(result).toMatchObject({ status: 'NO_REVIEWS', notableDetails: [] });
  expect(fixture.generate).toHaveBeenCalledTimes(1);
});

test('rejects an unsupported paraphrase even with an exact citation', async () => {
  const { service, supports, generate } = setup();
  const forged = selection(mixed);
  forged.notableDetails[0].text = 'A confirmed infestation.';
  Object.assign(forged, { overview: forged.notableDetails, notableDetails: [] });
  generate.mockResolvedValue(forged);
  supports.mockResolvedValue([false]);
  expect((await service.get('place')).status).toBe('UNAVAILABLE');
  expect(supports).toHaveBeenCalledTimes(1);
});

test('discards only the unsupported paraphrase when other cited reports pass', async () => {
  const { service, supports, generate } = setup();
  generate.mockResolvedValue({
    ...selection(mixed),
    overview: selection(accessible).notableDetails,
  });
  supports.mockResolvedValue([false, true]);
  const result = await service.get('place');
  expect(result.overview).toEqual([]);
  expect(result.notableDetails[0].text).toContain(mixed.content);
});

test('uses the exact source instead of exposing request-local reviewer labels', async () => {
  const { service, generate } = setup();
  const claim = selection(mixed).notableDetails[0];
  generate.mockResolvedValue({
    ...selection(mixed),
    overview: [{ ...claim, text: 'Reviewer R2 praised the food.' }],
  });
  const result = await service.get('place');
  expect(result.overview[0].text).toContain(mixed.content);
  expect(result.overview[0].text).not.toContain('R2');
  expect(result.overview[0].sourceReviewIds).toEqual([mixed.id]);
});
