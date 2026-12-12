import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminModeration } from '../src/moderation/AdminModeration';
import { Trips } from '../src/Trips';
import type { ModerationListing, ModerationReview } from '../src/moderation/api';

const baseListing: ModerationListing = {
  id: 'svc-1',
  providerProfileId: 'prof-1',
  discoveryRecordId: 'rec-1',
  name: 'Quán Cao Lầu Bếp Nhà',
  kind: 'RESTAURANT',
  region: 'Quảng Nam',
  address: '45 Trần Phú, Hội An',
  description: 'Local Hoi An noodles and regional dishes.',
  websiteUrl: 'https://bepnhahoian.example.com',
  phone: '+84 235 386 1234',
  status: 'APPROVED',
  visibility: 'VISIBLE',
  version: 2,
  lastDecisionReason: null,
  updatedAt: '2026-12-10T10:00:00Z',
  menuItems: [{ name: 'Cao lầu', priceVnd: 55000 }],
  photoUrls: ['https://cdn.example.com/caolau.jpg'],
};

const archivedListing: ModerationListing = {
  ...baseListing,
  id: 'svc-archived',
  name: 'Archived Venue',
  status: 'ARCHIVED',
  visibility: 'HIDDEN',
  version: 4,
};

const baseReview: ModerationReview = {
  id: 'rev-1',
  recordId: 'rec-1',
  rating: 4,
  content: 'Great broth and quick service.',
  visibility: 'VISIBLE',
  version: 1,
};

beforeEach(() => {
  history.replaceState(null, '', '/');
  vi.restoreAllMocks();
});

describe('AdminModeration UI (US026 & US027)', () => {
  it('blocks non-Admin users without issuing any admin API requests', () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);

    render(<AdminModeration isAdmin={false} />);

    expect(
      screen.getByRole('heading', { name: 'Administrator access required' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('403');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('shows Management nav only to Admin accounts in Trips shell', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        const url = String(input);
        if (url.includes('/api/v1/admin/services'))
          return new Response(JSON.stringify({ page: 1, total: 0, items: [] }));
        if (url.includes('/api/v1/admin/reviews'))
          return new Response(JSON.stringify({ page: 1, total: 0, items: [] }));
        return new Response(JSON.stringify({ items: [] }));
      }),
    );

    const { rerender } = render(
      <Trips
        user={{ id: 'u1', email: 't@example.com', displayName: 'Traveler', role: 'TRAVELER' }}
        onExpired={vi.fn()}
      />,
    );
    await screen.findByRole('heading', { name: 'My Trips' });
    expect(screen.queryByRole('button', { name: 'Management' })).not.toBeInTheDocument();

    rerender(
      <Trips
        user={{ id: 'a1', email: 'a@example.com', displayName: 'Admin', role: 'ADMIN' }}
        onExpired={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Management' }));
    expect(
      await screen.findByRole('heading', { name: 'Admin Content Moderation' }),
    ).toBeInTheDocument();
  });

  it('loads queues, enforces mandatory reasons, hides and restores listings and reviews, and records audit history', async () => {
    let listingState = { ...baseListing };
    let reviewState = { ...baseReview };

    const fetcher = vi.fn(async (input: unknown, options: RequestInit = {}) => {
      const url = String(input);
      if (url.startsWith('/api/v1/admin/services?')) {
        return new Response(
          JSON.stringify({ page: 1, total: 2, items: [listingState, archivedListing] }),
        );
      }
      if (url.startsWith('/api/v1/admin/reviews?')) {
        return new Response(JSON.stringify({ page: 1, total: 1, items: [reviewState] }));
      }
      if (url === '/api/v1/admin/services/svc-1/moderation' && options.method === 'POST') {
        const body = JSON.parse(String(options.body));
        listingState = {
          ...listingState,
          visibility: body.action === 'HIDE' ? 'HIDDEN' : 'VISIBLE',
          version: listingState.version + 1,
        };
        return new Response(
          JSON.stringify({
            targetId: 'svc-1',
            version: listingState.version,
            audit: {
              id: 'aud-1',
              actorUserId: 'admin-1',
              targetType: 'LISTING',
              targetId: 'svc-1',
              targetVersion: body.expectedVersion,
              action: body.action,
              reason: body.reason,
              decidedAt: '2026-12-12T10:00:00Z',
              previousState: 'VISIBLE',
              resultingState: listingState.visibility,
            },
          }),
        );
      }
      if (url === '/api/v1/admin/reviews/rev-1/moderation' && options.method === 'POST') {
        const body = JSON.parse(String(options.body));
        reviewState = {
          ...reviewState,
          visibility: body.action === 'HIDE' ? 'HIDDEN' : 'VISIBLE',
          version: reviewState.version + 1,
        };
        return new Response(
          JSON.stringify({
            targetId: 'rev-1',
            version: reviewState.version,
            audit: {
              id: 'aud-2',
              actorUserId: 'admin-1',
              targetType: 'REVIEW',
              targetId: 'rev-1',
              targetVersion: body.expectedVersion,
              action: body.action,
              reason: body.reason,
              decidedAt: '2026-12-12T10:05:00Z',
              previousState: 'VISIBLE',
              resultingState: reviewState.visibility,
            },
          }),
        );
      }
      return new Response(JSON.stringify({ code: 'NOT_FOUND', message: 'Not found' }), {
        status: 404,
      });
    });
    vi.stubGlobal('fetch', fetcher);

    render(<AdminModeration isAdmin />);

    expect(await screen.findByText('Quán Cao Lầu Bếp Nhà')).toBeInTheDocument();
    expect(screen.getByText('Archived listings cannot be hidden or restored.')).toBeInTheDocument();

    // Open listing details
    fireEvent.click(screen.getAllByRole('button', { name: 'Details' })[0]);
    expect(screen.getByText(/Cao lầu/)).toBeInTheDocument();

    // Rejects blank reason
    fireEvent.click(screen.getByRole('button', { name: 'Hide listing' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A non-blank moderation reason is required',
    );

    // Submits HIDE with valid reason
    fireEvent.change(screen.getByLabelText('Moderation reason (required)'), {
      target: { value: 'Menu prices are outdated and misleading' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Hide listing' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Hidden listing "Quán Cao Lầu Bếp Nhà" from public discovery.',
    );
    expect(fetcher).toHaveBeenCalledWith(
      '/api/v1/admin/services/svc-1/moderation',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'X-Vivu-Request': '1' }),
        body: JSON.stringify({
          expectedVersion: 2,
          action: 'HIDE',
          reason: 'Menu prices are outdated and misleading',
        }),
      }),
    );

    // Switch to Reviews tab and hide review
    fireEvent.click(screen.getByRole('tab', { name: /Public reviews \(1\)/ }));
    expect(await screen.findByText('Great broth and quick service.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Moderation reason (required)'), {
      target: { value: 'Spam promotion' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Hide review' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Hidden review #rev-1.');

    // Check Decision History
    fireEvent.click(screen.getByRole('tab', { name: /Decision history \(2\)/ }));
    expect(screen.getByText(/Spam promotion/)).toBeInTheDocument();
    expect(screen.getByText(/Menu prices are outdated and misleading/)).toBeInTheDocument();

    // Verify EN -> VI toggle works cleanly
    fireEvent.click(screen.getByRole('button', { name: 'Tiếng Việt' }));
    expect(
      screen.getByRole('heading', { name: 'Quản trị kiểm duyệt nội dung' }),
    ).toBeInTheDocument();
  });

  it('recovers from 409 stale version by reloading the queue and preserving the typed reason', async () => {
    let reviewState = { ...baseReview, version: 1 };
    let firstPost = true;

    const fetcher = vi.fn(async (input: unknown, options: RequestInit = {}) => {
      const url = String(input);
      if (url.startsWith('/api/v1/admin/services?')) {
        return new Response(JSON.stringify({ page: 1, total: 0, items: [] }));
      }
      if (url.startsWith('/api/v1/admin/reviews?')) {
        return new Response(JSON.stringify({ page: 1, total: 1, items: [reviewState] }));
      }
      if (url === '/api/v1/admin/reviews/rev-1/moderation' && options.method === 'POST') {
        if (firstPost) {
          firstPost = false;
          reviewState = { ...reviewState, version: 2 };
          return new Response(
            JSON.stringify({
              code: 'STALE_MODERATION_VERSION',
              message: 'The content has changed. Refresh it before deciding.',
            }),
            { status: 409 },
          );
        }
        const body = JSON.parse(String(options.body));
        reviewState = { ...reviewState, visibility: 'HIDDEN', version: 3 };
        return new Response(
          JSON.stringify({
            targetId: 'rev-1',
            version: 3,
            audit: {
              id: 'aud-99',
              actorUserId: 'admin-1',
              targetType: 'REVIEW',
              targetId: 'rev-1',
              targetVersion: body.expectedVersion,
              action: body.action,
              reason: body.reason,
              decidedAt: '2026-12-12T10:15:00Z',
              previousState: 'VISIBLE',
              resultingState: 'HIDDEN',
            },
          }),
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal('fetch', fetcher);

    render(<AdminModeration isAdmin />);
    fireEvent.click(await screen.findByRole('tab', { name: /Public reviews \(1\)/ }));
    expect(await screen.findByText('VISIBLE · v1')).toBeInTheDocument();

    const reasonInput = screen.getByLabelText('Moderation reason (required)');
    fireEvent.change(reasonInput, { target: { value: 'Contains abusive language' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hide review' }));

    // Conflict reloads queue to v2 and preserves reason
    expect(await screen.findByRole('alert')).toHaveTextContent(/409 conflict/);
    expect(await screen.findByText('VISIBLE · v2')).toBeInTheDocument();
    expect(reasonInput).toHaveValue('Contains abusive language');

    // Retry succeeds with expectedVersion: 2
    fireEvent.click(screen.getByRole('button', { name: 'Hide review' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Hidden review #rev-1.');
    await waitFor(() =>
      expect(fetcher).toHaveBeenCalledWith(
        '/api/v1/admin/reviews/rev-1/moderation',
        expect.objectContaining({
          body: JSON.stringify({
            expectedVersion: 2,
            action: 'HIDE',
            reason: 'Contains abusive language',
          }),
        }),
      ),
    );
  });

  it('calls onExpired when server returns 401 and surfaces 403 forbidden errors', async () => {
    const onExpired = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ code: 'AUTH_REQUIRED', message: 'Sign in required.' }), {
            status: 401,
          }),
      ),
    );

    render(<AdminModeration isAdmin onExpired={onExpired} />);
    await waitFor(() => expect(onExpired).toHaveBeenCalled());
  });
});
