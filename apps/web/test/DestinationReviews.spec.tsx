import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { PlaceDetail } from '../src/trips/Discovery';
import { designPlaces } from '../src/trips/destinations';

const hoiAn = designPlaces.find((place) => place.id === 'hoi-an')!;
const record = {
  ...hoiAn.catalog,
  kind: 'DESTINATION',
  id: 'c33a0000-0000-4000-8000-000000000003',
};
function details(place = hoiAn, onExplore = vi.fn(), onExpired = vi.fn()) {
  return (
    <PlaceDetail
      onExpired={onExpired}
      place={place}
      onExplore={onExplore}
      onAdd={vi.fn()}
      onDetails={vi.fn()}
    />
  );
}
function openReviews() {
  fireEvent.click(screen.getByRole('button', { name: 'View Reviews' }));
}

it('US018-AC09 retries a failed lookup and opens live reviews by UUID on demand', async () => {
  const request = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(Response.json({ items: [record], total: 1 }))
    .mockResolvedValueOnce(
      Response.json({
        reviews: [{ id: 'r1', content: 'Beautiful lanterns', rating: 4 }],
        count: 1,
        averageRating: 4,
      }),
    );
  vi.stubGlobal('fetch', request);
  render(details());
  expect(request).not.toHaveBeenCalled();
  openReviews();
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Beautiful lanterns')).toBeVisible();
  expect(screen.getByText('★ 4.0')).toBeVisible();
  expect(request.mock.calls[2][0]).toBe(`/api/discovery/${record.id}/reviews`);
  expect(screen.getByRole('button', { name: /Write a review/ })).toBeVisible();
});

it.each(['lookup', 'reviews', 'summary', 'submit'])(
  'expires the session on a 401 during %s',
  async (stage) => {
    const expired = vi.fn();
    const request = vi.fn();
    if (stage !== 'lookup')
      request.mockResolvedValueOnce(Response.json({ items: [record], total: 1 }));
    if (stage === 'summary' || stage === 'submit')
      request.mockResolvedValueOnce(Response.json({ reviews: [], averageRating: null, count: 0 }));
    request.mockResolvedValueOnce(Response.json({}, { status: 401 }));
    vi.stubGlobal('fetch', request);
    render(details(hoiAn, vi.fn(), expired));
    openReviews();
    if (stage === 'summary')
      fireEvent.click(await screen.findByRole('button', { name: 'Get review summary' }));
    if (stage === 'submit') {
      fireEvent.click(await screen.findByRole('button', { name: /Write a review/ }));
      fireEvent.change(screen.getByLabelText('Your experience'), {
        target: { value: 'The old town was beautiful.' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Submit review' }));
    }
    await waitFor(() => expect(expired).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('alert')).toBeNull();
  },
);

it.each([
  { items: [], total: 0 },
  { items: [record, { ...record, id: 'c33a0000-0000-4000-8000-000000000004' }], total: 2 },
  { items: [record], total: 2 },
  { items: [{ ...record, region: 'Hà Nội' }], total: 1 },
  { items: [{ ...record, id: hoiAn.id }], total: 1 },
])('offers Explore without reading or writing reviews for an unsafe match %#', async (page) => {
  const request = vi.fn().mockResolvedValue(Response.json(page));
  vi.stubGlobal('fetch', request);
  const explore = vi.fn();
  render(details(hoiAn, explore));
  openReviews();
  fireEvent.click(await screen.findByRole('button', { name: 'Search Explore' }));
  expect(explore).toHaveBeenCalledWith(hoiAn.catalog.name);
  expect(request).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('cancels the lookup, ignores a late 401 and resets the panel when opening a nearby place', async () => {
  const expired = vi.fn();
  let finish!: (response: Response) => void;
  const pending = new Promise<Response>((resolve) => {
    finish = resolve;
  });
  const request = vi.fn(() => pending);
  vi.stubGlobal('fetch', request);
  const view = render(details(hoiAn, vi.fn(), expired));
  openReviews();
  const signal = vi.mocked(fetch).mock.calls[0][1]?.signal;
  view.rerender(details(designPlaces[0], vi.fn(), expired));
  expect(signal?.aborted).toBe(true);
  await act(async () => {
    finish(Response.json({}, { status: 401 }));
    await pending;
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  expect(expired).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'View Reviews' })).toBeVisible();
});
