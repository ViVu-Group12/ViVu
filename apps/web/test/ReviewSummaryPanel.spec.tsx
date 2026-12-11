import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ReviewSummaryPanel } from '../src/reviews/ReviewSummaryPanel';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('links an attributed notable report to original review text', async () => {
  const text = 'The food was delicious, but I saw a rat that day.';
  const fetch = vi.fn(async () =>
    Response.json({
      status: 'AVAILABLE',
      coverageDescription: 'Analyzed 1 of 1 eligible reviews.',
      overview: [],
      pros: [],
      cons: [],
      notableDetails: [
        {
          text,
          polarity: 'MIXED',
          sourceReviewIds: ['review-1'],
          sourceReferences: [
            { reviewId: 'review-1', excerpt: text, reviewDate: '2026-11-12T00:00:00.000Z' },
          ],
        },
      ],
    }),
  );
  vi.stubGlobal('fetch', fetch);
  render(<ReviewSummaryPanel recordId="place/1" originalsId="originals" />);
  fireEvent.click(screen.getByRole('button', { name: 'Get review summary' }));
  expect(await screen.findByText('Notable reports')).toBeTruthy();
  expect(screen.getByText('Mixed report')).toBeTruthy();
  expect(screen.getByText('Source review from 2026-11-12')).toBeTruthy();
  expect(screen.getByText('Open original review').getAttribute('href')).toBe('#review-review-1');
  expect(fetch).toHaveBeenCalledWith(
    '/api/v1/discovery/place%2F1/review-summary',
    expect.anything(),
  );
});

test.each([
  ['model failure', Response.json({ status: 'UNAVAILABLE' }), 'Summary unavailable.'],
  ['server failure', Response.json({}, { status: 503 }), 'Summary unavailable.'],
  ['empty set', Response.json({ status: 'NO_REVIEWS' }), 'No eligible reviews yet.'],
])('keeps originals usable on %s', async (_state, response, message) => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => response),
  );
  render(<ReviewSummaryPanel recordId="place" originalsId="originals" />);
  fireEvent.click(screen.getByRole('button', { name: 'Get review summary' }));
  expect(await screen.findByText(message, { exact: false })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Read original reviews' }).getAttribute('href')).toBe(
    '#originals',
  );
});
