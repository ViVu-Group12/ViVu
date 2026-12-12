import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { App } from '../src/App';
import { AdminModeration } from '../src/admin/AdminModeration';

const listing = {
  id: 'listing/1',
  name: 'Coastal Hotel',
  address: 'Da Nang',
  description: 'Near the beach.',
  status: 'APPROVED',
  visibility: 'VISIBLE',
  version: 3,
};
const review = {
  id: 'review-1',
  recordId: 'hotel-1',
  rating: 4,
  content: 'Quiet room.',
  visibility: 'HIDDEN',
  version: 2,
};
const queue = (...items: unknown[]) => Response.json({ items, page: 1, total: items.length });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  history.replaceState(null, '', '/');
});

test('route denies a Traveler before requesting either queue', async () => {
  history.replaceState(null, '', '/admin/moderation');
  const fetchMock = vi.fn(async () => Response.json({ id: 'traveler', role: 'TRAVELER' }));
  vi.stubGlobal('fetch', fetchMock);
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Only administrators');
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('Admin route loads both queues and submits the live listing decision with CSRF header', async () => {
  history.replaceState(null, '', '/admin/moderation');
  const fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
    if (url === '/api/v1/me') return Response.json({ id: 'admin', role: 'ADMIN' });
    if (options?.method === 'POST')
      return Response.json({
        targetId: listing.id,
        version: 4,
        audit: { id: 'audit-1', resultingState: 'HIDDEN' },
      });
    return url.includes('/services') ? queue(listing) : queue(review);
  });
  vi.stubGlobal('fetch', fetchMock);
  render(<App />);
  const hide = await screen.findByRole('button', { name: 'Hide listing' });
  expect(hide).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Reason for hiding'), {
    target: { value: '  Duplicate listing  ' },
  });
  fireEvent.click(hide);
  expect(await screen.findByRole('status')).toHaveTextContent('Content hidden. Audit ID audit-1');
  expect(screen.getByText('Hidden · Version 4')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/v1/admin/services/listing%2F1/moderation',
    expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ 'X-Vivu-Request': '1' }),
      body: JSON.stringify({ action: 'HIDE', expectedVersion: 3, reason: 'Duplicate listing' }),
    }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Reviews' }));
  expect(await screen.findByText(review.content)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Restore review' })).toBeDisabled();
});

test('a stale restore reloads the review, preserves the reason and retries against the new version', async () => {
  let version = 2;
  const fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
    if (options?.method === 'POST') {
      if (version === 2) {
        version = 3;
        return Response.json({}, { status: 409 });
      }
      return Response.json({
        targetId: review.id,
        version: 4,
        audit: { id: 'audit-2', resultingState: 'VISIBLE' },
      });
    }
    return url.includes('/reviews') ? queue({ ...review, version }) : queue();
  });
  vi.stubGlobal('fetch', fetchMock);
  render(<AdminModeration role="ADMIN" onExpired={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Reviews' }));
  const reason = await screen.findByLabelText('Reason for restoring');
  fireEvent.change(reason, { target: { value: 'Reviewed again' } });
  fireEvent.click(screen.getByRole('button', { name: 'Restore review' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Review the current version');
  expect(screen.getByText('Hidden · Version 3')).toBeInTheDocument();
  expect(reason).toHaveValue('Reviewed again');
  fireEvent.click(screen.getByRole('button', { name: 'Restore review' }));
  expect(await screen.findByText('Visible · Version 4')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/v1/admin/reviews/review-1/moderation',
    expect.objectContaining({
      body: JSON.stringify({ action: 'RESTORE', expectedVersion: 3, reason: 'Reviewed again' }),
    }),
  );
});

test('queue load failure offers retry without presenting fixture data', async () => {
  const fetchMock = vi
    .fn<() => Promise<Response>>()
    .mockResolvedValueOnce(Response.json({}, { status: 503 }))
    .mockResolvedValueOnce(queue({ ...listing, status: 'PENDING' }));
  vi.stubGlobal('fetch', fetchMock);
  render(<AdminModeration role="ADMIN" onExpired={vi.fn()} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load');
  fireEvent.click(screen.getByRole('button', { name: 'Reload queue' }));
  expect(await screen.findByText(/Current status pending/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Hide listing' })).toBeNull();
});
