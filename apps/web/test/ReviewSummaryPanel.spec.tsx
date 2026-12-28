import { afterEach, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { CatalogReviews } from '../src/reviews/CatalogReviews';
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

test('aborts an in-flight summary when the selected record changes', () => {
  const fetch = vi.fn<typeof globalThis.fetch>(() => new Promise<Response>(() => {}));
  vi.stubGlobal('fetch', fetch);
  const view = render(<ReviewSummaryPanel recordId="first" originalsId="reviews" />);
  fireEvent.click(screen.getByText('Get review summary'));
  view.rerender(<ReviewSummaryPanel recordId="second" originalsId="reviews" />);
  expect(fetch.mock.calls[0][1]?.signal?.aborted).toBe(true);
});

test('switching places clears original reviews and ignores an obsolete response', async () => {
  const page = (content: string) =>
    Response.json({ reviews: [{ id: 'r', rating: 4, content, submittedAt: null }] });
  let finish!: (response: Response) => void;
  const pending = new Promise<Response>((resolve) => {
    finish = resolve;
  });
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(page('First place'))
    .mockReturnValueOnce(pending)
    .mockResolvedValueOnce(page('Second place'));
  vi.stubGlobal('fetch', fetch);
  const view = render(<CatalogReviews recordId="first" />);

  expect(await screen.findByText('First place')).toBeTruthy();
  view.rerender(<CatalogReviews recordId="other" />);
  expect(screen.queryByText('First place')).toBeNull();

  view.rerender(<CatalogReviews recordId="second" />);
  expect(fetch.mock.calls[1][1]?.signal?.aborted).toBe(true);
  expect(screen.queryByText('Loading original reviews...')).toBeNull();

  expect(await screen.findByText('Second place')).toBeTruthy();
  await act(async () => {
    finish(page('Late response'));
    await pending;
  });
  expect(screen.queryByText('Late response')).toBeNull();
  expect(screen.getByText('Second place')).toBeTruthy();
});

test('shows retry timing and keeps independent original review access', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        reviews: [{ id: 'r', rating: 4, content: 'Accessible entrance.', submittedAt: null }],
      }),
    )
    .mockResolvedValueOnce(Response.json({}, { status: 429, headers: { 'Retry-After': '17' } }));
  vi.stubGlobal('fetch', fetch);
  render(<CatalogReviews recordId="place" />);
  fireEvent.click(screen.getByText('Get review summary'));
  expect(await screen.findByText(/17 seconds/)).toBeTruthy();
  fireEvent.click(screen.getByText('Read original reviews'));
  expect(await screen.findByText('Accessible entrance.')).toBeTruthy();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch).toHaveBeenCalledWith('/api/discovery/place/reviews', expect.anything());
});

test('focuses the single already loaded source review', async () => {
  const row = { id: 'r1', content: 'Excellent soup', rating: 5 };
  const mock = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ reviews: [row], count: 1, averageRating: 5 }))
    .mockResolvedValueOnce(
      Response.json({
        status: 'AVAILABLE',
        coverageDescription: 'One review',
        overview: [],
        pros: [],
        cons: [],
        notableDetails: [
          {
            text: 'Good food',
            polarity: 'POSITIVE',
            sourceReviewIds: ['r1'],
            sourceReferences: [{ reviewId: 'r1', excerpt: 'soup', reviewDate: '2026-12-01' }],
          },
        ],
      }),
    );
  vi.stubGlobal('fetch', mock);
  render(<CatalogReviews recordId="place" />);
  await screen.findByText(row.content);
  fireEvent.click(screen.getByText('Get review summary'));
  fireEvent.click(await screen.findByText('Open original review'));
  expect(document.activeElement?.id).toBe('review-r1');
  expect(screen.getAllByText(row.content)).toHaveLength(1);
  expect(mock).toHaveBeenCalledTimes(2);
});
