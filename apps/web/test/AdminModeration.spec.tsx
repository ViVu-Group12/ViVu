import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminModeration } from '../src/moderation/AdminModeration';
import type { ModerationListing, ModerationReview } from '../src/moderation/api';

const baseListing: ModerationListing = {
  id: 'svc-1',
  providerProfileId: 'prof-1',
  providerProfileStatus: 'APPROVED',
  parentApproved: true,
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
  photoUrls: [
    'https://cdn.example.com/caolau.jpg',
    'http://insecure.example.com/pic.jpg',
    'javascript:alert(1)',
    'data:image/svg+xml,<svg/>',
  ],
};

const archivedListing: ModerationListing = {
  ...baseListing,
  id: 'svc-archived',
  name: 'Archived Venue',
  status: 'ARCHIVED',
  visibility: 'HIDDEN',
  version: 4,
};

const unapprovedParentListing: ModerationListing = {
  ...baseListing,
  id: 'svc-unapproved-parent',
  name: 'Approved Listing With Pending Parent',
  status: 'APPROVED',
  providerProfileStatus: 'PENDING',
  parentApproved: false,
  visibility: 'VISIBLE',
  version: 3,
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

  it('supports embedded mode for a shared #admin workspace shell', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        const url = String(input);
        if (url.startsWith('/api/admin/services'))
          return new Response(JSON.stringify({ page: 1, total: 0, items: [] }));
        if (url.startsWith('/api/admin/reviews'))
          return new Response(JSON.stringify({ page: 1, total: 0, items: [] }));
        return new Response(JSON.stringify({}), { status: 404 });
      }),
    );

    render(<AdminModeration isAdmin embedded />);

    expect(
      await screen.findByText('No service listings match the current filter.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('main')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Admin Content Moderation' }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Refresh queues' })).toBeEnabled(),
    );
  });

  it('loads queues, enforces mandatory reasons, filters non-HTTPS photos, blocks unapproved parents, and records audit history', async () => {
    let listingState = { ...baseListing };
    let reviewState = { ...baseReview };

    const fetcher = vi.fn(async (input: unknown, options: RequestInit = {}) => {
      const url = String(input);
      if (url.startsWith('/api/admin/services?')) {
        return new Response(
          JSON.stringify({
            page: 1,
            total: 3,
            items: [listingState, archivedListing, unapprovedParentListing],
          }),
        );
      }
      if (url.startsWith('/api/admin/reviews?')) {
        return new Response(JSON.stringify({ page: 1, total: 1, items: [reviewState] }));
      }
      if (url === '/api/admin/services/svc-1/moderation' && options.method === 'POST') {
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
      if (url === '/api/admin/reviews/rev-1/moderation' && options.method === 'POST') {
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
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Refresh queues' })).toBeEnabled(),
    );

    // Archived and unapproved-parent listings cannot be moderated
    expect(screen.getByText('Archived listings cannot be hidden or restored.')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Cannot hide or restore this listing while its parent provider profile is not approved.',
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Hide listing' })).toHaveLength(1);

    // Open listing details and verify only HTTPS photo URLs render
    fireEvent.click(screen.getAllByRole('button', { name: 'Details' })[0]);
    expect(screen.getByText(/Cao lầu/)).toBeInTheDocument();
    const images = screen.getAllByRole('img', { name: 'Quán Cao Lầu Bếp Nhà' });
    expect(images).toHaveLength(1);
    expect(images[0]).toHaveAttribute('src', 'https://cdn.example.com/caolau.jpg');

    // Rejects blank reason
    fireEvent.click(screen.getByRole('button', { name: 'Hide listing' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A non-blank moderation reason is required',
    );

    const tooLong = 'x'.repeat(1001);
    fireEvent.change(screen.getByLabelText('Moderation reason (required)'), {
      target: { value: tooLong },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Hide listing' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Use at most 1000 characters');
    expect(screen.getByLabelText('Moderation reason (required)')).toHaveValue(tooLong);
    expect(fetcher.mock.calls.some(([, options]) => options?.method === 'POST')).toBe(false);

    // Submits HIDE with valid reason
    fireEvent.change(screen.getByLabelText('Moderation reason (required)'), {
      target: { value: 'Menu prices are outdated and misleading' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Hide listing' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Hidden listing "Quán Cao Lầu Bếp Nhà" from public discovery.',
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Restore listing' })).toBeEnabled(),
    );
    expect(fetcher).toHaveBeenCalledWith(
      '/api/admin/services/svc-1/moderation',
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
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Restore review' })).toBeEnabled(),
    );

    // Check Decision History
    fireEvent.click(screen.getByRole('tab', { name: /Decision history \(2\)/ }));
    expect(screen.getByText(/Spam promotion/)).toBeInTheDocument();
    expect(screen.getByText(/Menu prices are outdated and misleading/)).toBeInTheDocument();
  });

  it('namespaces reason drafts across listings and reviews sharing the same ID', async () => {
    const sharedListing: ModerationListing = { ...baseListing, id: 'shared-1' };
    const sharedReview: ModerationReview = { ...baseReview, id: 'shared-1' };

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        const url = String(input);
        if (url.startsWith('/api/admin/services?')) {
          return new Response(JSON.stringify({ page: 1, total: 1, items: [sharedListing] }));
        }
        if (url.startsWith('/api/admin/reviews?')) {
          return new Response(JSON.stringify({ page: 1, total: 1, items: [sharedReview] }));
        }
        return new Response(JSON.stringify({}), { status: 404 });
      }),
    );

    render(<AdminModeration isAdmin />);
    expect(await screen.findByText('Quán Cao Lầu Bếp Nhà')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Refresh queues' })).toBeEnabled(),
    );

    fireEvent.change(screen.getByLabelText('Moderation reason (required)'), {
      target: { value: 'Listing-only draft reason' },
    });

    fireEvent.click(screen.getByRole('tab', { name: /Public reviews \(1\)/ }));
    const reviewInput = screen.getByLabelText('Moderation reason (required)');
    expect(reviewInput).toHaveValue('');

    fireEvent.change(reviewInput, { target: { value: 'Review-only draft reason' } });
    fireEvent.click(screen.getByRole('tab', { name: /Service listings \(1\)/ }));
    expect(screen.getByLabelText('Moderation reason (required)')).toHaveValue(
      'Listing-only draft reason',
    );
  });

  it('recovers from 409 stale version and distinguishes 409 ineligible transitions', async () => {
    let listingState: ModerationListing = { ...baseListing, version: 2 };
    let reviewState = { ...baseReview, version: 1 };
    let firstReviewPost = true;

    const fetcher = vi.fn(async (input: unknown, options: RequestInit = {}) => {
      const url = String(input);
      if (url.startsWith('/api/admin/services?')) {
        return new Response(JSON.stringify({ page: 1, total: 1, items: [listingState] }));
      }
      if (url.startsWith('/api/admin/reviews?')) {
        return new Response(JSON.stringify({ page: 1, total: 1, items: [reviewState] }));
      }
      if (url === '/api/admin/services/svc-1/moderation' && options.method === 'POST') {
        listingState = { ...listingState, parentApproved: false, providerProfileStatus: 'PENDING' };
        return new Response(
          JSON.stringify({
            code: 'INVALID_MODERATION_TRANSITION',
            message: 'The content is not eligible for this action.',
          }),
          { status: 409 },
        );
      }
      if (url === '/api/admin/reviews/rev-1/moderation' && options.method === 'POST') {
        if (firstReviewPost) {
          firstReviewPost = false;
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
    expect(await screen.findByText('Quán Cao Lầu Bếp Nhà')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Refresh queues' })).toBeEnabled(),
    );

    // Ineligible 409 transition on listing shows ineligibility message and refreshes state
    fireEvent.change(screen.getByLabelText('Moderation reason (required)'), {
      target: { value: 'Temporary hide check' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Hide listing' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/not eligible for moderation/);
    expect(
      await screen.findByText(
        'Cannot hide or restore this listing while its parent provider profile is not approved.',
      ),
    ).toBeInTheDocument();

    // Switch to reviews for stale 409 version recovery
    fireEvent.click(screen.getByRole('tab', { name: /Public reviews \(1\)/ }));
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
      expect(screen.getByRole('button', { name: 'Restore review' })).toBeEnabled(),
    );
    expect(fetcher).toHaveBeenCalledWith(
      '/api/admin/reviews/rev-1/moderation',
      expect.objectContaining({
        body: JSON.stringify({
          expectedVersion: 2,
          action: 'HIDE',
          reason: 'Contains abusive language',
        }),
      }),
    );
  });

  it('ignores out-of-order responses when filters change rapidly', async () => {
    let resolveFirst!: (value: Response) => void;
    const firstPromise = new Promise<Response>((resolve) => {
      resolveFirst = resolve;
    });

    vi.stubGlobal(
      'fetch',
      vi.fn((input: unknown) => {
        const url = String(input);
        if (url === '/api/admin/services?page=1&pageSize=20') {
          return firstPromise;
        }
        if (url === '/api/admin/services?page=1&pageSize=20&status=ARCHIVED') {
          return Promise.resolve(
            new Response(JSON.stringify({ page: 1, total: 1, items: [archivedListing] })),
          );
        }
        if (url.startsWith('/api/admin/reviews?')) {
          return Promise.resolve(JSON.stringify({ page: 1, total: 0, items: [] })).then(
            (body) => new Response(body),
          );
        }
        return Promise.resolve(new Response(JSON.stringify({}), { status: 404 }));
      }),
    );

    render(<AdminModeration isAdmin />);

    fireEvent.change(screen.getByLabelText('Filter status (Service listings)'), {
      target: { value: 'ARCHIVED' },
    });
    expect(await screen.findByText('Archived Venue')).toBeInTheDocument();

    // Now resolve the older slower request — it must NOT overwrite the newer ARCHIVED result
    resolveFirst(new Response(JSON.stringify({ page: 1, total: 1, items: [baseListing] })));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Refresh queues' })).toBeEnabled(),
    );
    expect(screen.getByText('Archived Venue')).toBeInTheDocument();
    expect(screen.queryByText('Quán Cao Lầu Bếp Nhà')).not.toBeInTheDocument();
  });

  it('filters service listings by visibility and resets pagination to page 1', async () => {
    const hiddenListing: ModerationListing = {
      ...baseListing,
      id: 'svc-hidden',
      name: 'Hidden Hoi An Bistro',
      visibility: 'HIDDEN',
    };
    const requestedUrls: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        const url = String(input);
        requestedUrls.push(url);
        if (url.startsWith('/api/admin/services?')) {
          const parsed = new URL(url, 'http://localhost');
          const visibility = parsed.searchParams.get('visibility');
          if (visibility === 'HIDDEN') {
            return new Response(JSON.stringify({ page: 1, total: 1, items: [hiddenListing] }));
          }
          if (visibility === 'VISIBLE') {
            return new Response(JSON.stringify({ page: 1, total: 1, items: [baseListing] }));
          }
          return new Response(
            JSON.stringify({
              page: Number(parsed.searchParams.get('page') ?? '1'),
              total: 25,
              items: [baseListing],
            }),
          );
        }
        if (url.startsWith('/api/admin/reviews?')) {
          return new Response(JSON.stringify({ page: 1, total: 0, items: [] }));
        }
        return new Response(JSON.stringify({}), { status: 404 });
      }),
    );

    render(<AdminModeration isAdmin />);
    expect(await screen.findByText('Quán Cao Lầu Bếp Nhà')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Refresh queues' })).toBeEnabled(),
    );

    // Advance to page 2 first
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(requestedUrls).toContain('/api/admin/services?page=2&pageSize=20'));
    expect(screen.getByText('Page 2 of 2 · 25 total')).toBeInTheDocument();

    // Selecting HIDDEN resets page to 1 and includes visibility=HIDDEN
    fireEvent.change(screen.getByLabelText('Visibility (Service listings)'), {
      target: { value: 'HIDDEN' },
    });
    expect(await screen.findByText('Hidden Hoi An Bistro')).toBeInTheDocument();
    expect(requestedUrls).toContain('/api/admin/services?page=1&pageSize=20&visibility=HIDDEN');
    expect(screen.getByText('Page 1 of 1 · 1 total')).toBeInTheDocument();

    // Combining with status filter sends both status and visibility
    fireEvent.change(screen.getByLabelText('Filter status (Service listings)'), {
      target: { value: 'APPROVED' },
    });
    await waitFor(() =>
      expect(requestedUrls).toContain(
        '/api/admin/services?page=1&pageSize=20&status=APPROVED&visibility=HIDDEN',
      ),
    );

    // Clearing visibility omits visibility while preserving status
    fireEvent.change(screen.getByLabelText('Visibility (Service listings)'), {
      target: { value: '' },
    });
    await waitFor(() =>
      expect(requestedUrls).toContain('/api/admin/services?page=1&pageSize=20&status=APPROVED'),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Refresh queues' })).toBeEnabled(),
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

    const { unmount } = render(<AdminModeration isAdmin onExpired={onExpired} />);
    await waitFor(() => expect(onExpired).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Refresh queues' })).toBeEnabled(),
    );
    unmount();

    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ code: 'ADMIN_REQUIRED', message: 'Admin only.' }), {
            status: 403,
          }),
      ),
    );
    render(<AdminModeration isAdmin />);
    expect(
      await screen.findByText('Administrator permission required (403 Forbidden).'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Refresh queues' })).toBeEnabled(),
    );
  });
});
