import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminWorkspace } from '../src/admin/AdminWorkspace';
import { Trips } from '../src/Trips';
import type { AdminProviderProfile, AdminServiceListing } from '../src/admin/api';

const pendingProfile: AdminProviderProfile = {
  id: '11111111-1111-4111-8111-111111111111',
  ownerUserId: 'user-owner-1',
  businessName: 'Hoi An Lantern Bistro Group',
  address: '12 Nguyen Thai Hoc, Hoi An',
  contactEmail: 'owner@lanternbistro.example.com',
  websiteUrl: 'https://lanternbistro.example.com',
  phone: '+84 235 386 9999',
  status: 'PENDING',
  version: 1,
  lastDecisionReason: null,
  updatedAt: '2026-12-18T08:00:00.000Z',
  photoUrls: [
    'https://cdn.example.com/bistro-front.jpg',
    'http://insecure.example.com/pic.jpg',
    'javascript:alert(1)',
  ],
};

const approvedProfile: AdminProviderProfile = {
  ...pendingProfile,
  id: '22222222-2222-4222-8222-222222222222',
  businessName: 'Da Nang Riverside Stay',
  status: 'APPROVED',
  version: 2,
  lastDecisionReason: 'Verified business details.',
};

const pendingRestaurant: AdminServiceListing = {
  id: '33333333-3333-4333-8333-333333333333',
  providerProfileId: pendingProfile.id,
  providerProfileStatus: 'PENDING',
  discoveryRecordId: null,
  name: 'Lantern Cao Lau Kitchen',
  kind: 'RESTAURANT',
  region: 'Hoi An',
  address: '12 Nguyen Thai Hoc, Hoi An',
  description: 'Authentic Hoi An noodles and regional plates.',
  websiteUrl: 'https://lanternbistro.example.com/menu',
  phone: '+84 235 386 9999',
  status: 'PENDING',
  visibility: 'VISIBLE',
  version: 1,
  lastDecisionReason: null,
  updatedAt: '2026-12-18T08:10:00.000Z',
  menuItems: [{ name: 'Cao lau dac biet', priceVnd: 65000 }],
  photoUrls: [
    'https://cdn.example.com/caolau.jpg',
    'data:image/svg+xml,<svg/>',
    'http://plain.example.com/dish.jpg',
  ],
};

const pendingHiddenHotel: AdminServiceListing = {
  id: '44444444-4444-4444-8444-444444444444',
  providerProfileId: approvedProfile.id,
  providerProfileStatus: 'APPROVED',
  discoveryRecordId: 'rec-hotel-1',
  name: 'Riverside Boutique Hotel',
  kind: 'HOTEL',
  region: 'Da Nang',
  address: '88 Bach Dang, Da Nang',
  description: 'Updated room descriptions and nightly rates.',
  websiteUrl: 'https://riverside.example.com',
  phone: '+84 236 399 1234',
  status: 'PENDING',
  visibility: 'HIDDEN',
  version: 3,
  lastDecisionReason: 'Previously hidden due to outdated pricing.',
  updatedAt: '2026-12-18T08:20:00.000Z',
  indicativeNightlyPriceVnd: 1200000,
  photoUrls: ['https://cdn.example.com/hotel-lobby.jpg'],
};

beforeEach(() => {
  history.replaceState(null, '', '/');
  vi.restoreAllMocks();
});

describe('AdminWorkspace Approval UI (US025 & US026)', () => {
  it('blocks non-Admin users without issuing any admin API requests', () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);

    render(<AdminWorkspace isAdmin={false} />);

    expect(
      screen.getByRole('heading', { name: 'Administrator access required' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('403');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('shows Management nav only to Admin accounts (not Traveler or Provider) and mounts AdminWorkspace', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        const url = String(input);
        if (url.startsWith('/api/admin/providers'))
          return new Response(JSON.stringify({ page: 1, total: 0, items: [] }));
        if (url.startsWith('/api/admin/services'))
          return new Response(JSON.stringify({ page: 1, total: 0, items: [] }));
        if (url.startsWith('/api/admin/reviews'))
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
        user={{ id: 'p1', email: 'p@example.com', displayName: 'Provider', role: 'PROVIDER' }}
        onExpired={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Management' })).not.toBeInTheDocument();

    rerender(
      <Trips
        user={{ id: 'a1', email: 'a@example.com', displayName: 'Admin', role: 'ADMIN' }}
        onExpired={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Management' }));
    expect(await screen.findByRole('heading', { name: 'Admin Management' })).toBeInTheDocument();
    expect(
      await screen.findByText('No provider applications match the current filter.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Provider Applications/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Service Listings/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Review Moderation/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Audit History/ })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Refresh queues' })).toBeEnabled(),
    );
  });

  it('preserves entered feedback notes across flattened AdminWorkspace tabs', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        const url = String(input);
        if (url.startsWith('/api/admin/providers'))
          return new Response(JSON.stringify({ page: 1, total: 1, items: [pendingProfile] }));
        if (url.startsWith('/api/admin/services'))
          return new Response(JSON.stringify({ page: 1, total: 0, items: [] }));
        if (url.startsWith('/api/admin/reviews'))
          return new Response(JSON.stringify({ page: 1, total: 0, items: [] }));
        return new Response(JSON.stringify({}), { status: 404 });
      }),
    );

    render(<AdminWorkspace isAdmin />);
    expect(await screen.findByText('Hoi An Lantern Bistro Group')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Refresh queues' })).toBeEnabled(),
    );

    const reasonInput = screen.getByLabelText(
      'Feedback note (optional for Approve, required for Reject)',
    );
    fireEvent.change(reasonInput, { target: { value: 'Keep this draft across tabs' } });

    fireEvent.click(screen.getByRole('tab', { name: /Review Moderation/ }));
    expect(screen.getByText('No reviews match the current filter.')).toBeVisible();

    fireEvent.click(screen.getByRole('tab', { name: /Provider Applications/ }));
    expect(
      screen.getByLabelText('Feedback note (optional for Approve, required for Reject)'),
    ).toHaveValue('Keep this draft across tabs');
  });

  it('approves/rejects provider profiles and service listings, enforces rejection reasons, filters non-HTTPS photos, and shows HIDDEN re-approval notice', async () => {
    let profileState: AdminProviderProfile = { ...pendingProfile };
    let hotelState: AdminServiceListing = { ...pendingHiddenHotel };

    const fetcher = vi.fn(async (input: unknown, options: RequestInit = {}) => {
      const url = String(input);
      if (url.startsWith('/api/admin/providers?')) {
        return new Response(
          JSON.stringify({ page: 1, total: 2, items: [profileState, approvedProfile] }),
        );
      }
      if (url.startsWith('/api/admin/services?')) {
        return new Response(
          JSON.stringify({ page: 1, total: 2, items: [pendingRestaurant, hotelState] }),
        );
      }
      if (url.startsWith('/api/admin/reviews?')) {
        return new Response(JSON.stringify({ page: 1, total: 0, items: [] }));
      }
      if (
        url === `/api/admin/providers/${pendingProfile.id}/decisions` &&
        options.method === 'POST'
      ) {
        const body = JSON.parse(String(options.body));
        profileState = {
          ...profileState,
          status: body.action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
          version: profileState.version + 1,
          lastDecisionReason: body.reason ?? null,
        };
        return new Response(
          JSON.stringify({
            targetId: pendingProfile.id,
            version: profileState.version,
            audit: {
              id: 'aud-prov-1',
              actorUserId: 'admin-1',
              targetType: 'PROFILE',
              targetId: pendingProfile.id,
              targetVersion: body.expectedVersion,
              action: body.action,
              reason: body.reason ?? null,
              decidedAt: '2026-12-19T01:00:00.000Z',
              previousState: 'PENDING',
              resultingState: profileState.status,
            },
          }),
        );
      }
      if (
        url === `/api/admin/services/${pendingHiddenHotel.id}/decisions` &&
        options.method === 'POST'
      ) {
        const body = JSON.parse(String(options.body));
        hotelState = {
          ...hotelState,
          status: body.action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
          version: hotelState.version + 1,
          lastDecisionReason: body.reason ?? null,
        };
        return new Response(
          JSON.stringify({
            targetId: pendingHiddenHotel.id,
            version: hotelState.version,
            audit: {
              id: 'aud-svc-1',
              actorUserId: 'admin-1',
              targetType: 'LISTING',
              targetId: pendingHiddenHotel.id,
              targetVersion: body.expectedVersion,
              action: body.action,
              reason: body.reason ?? null,
              decidedAt: '2026-12-19T01:05:00.000Z',
              previousState: 'PENDING',
              resultingState: hotelState.status,
            },
          }),
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal('fetch', fetcher);

    render(<AdminWorkspace isAdmin />);
    expect(await screen.findByText('Hoi An Lantern Bistro Group')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Refresh queues' })).toBeEnabled(),
    );

    // Non-pending profile shows read-only message
    expect(
      screen.getByText('Only pending applications can be approved or rejected.'),
    ).toBeInTheDocument();

    // Verify only safe HTTPS photo renders upfront
    const profilePhotos = screen.getAllByRole('img', { name: 'Hoi An Lantern Bistro Group' });
    expect(profilePhotos).toHaveLength(1);
    expect(profilePhotos[0]).toHaveAttribute('src', 'https://cdn.example.com/bistro-front.jpg');

    // Reject requires non-blank reason
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Please enter a brief reason before completing this action.',
    );

    // Approve with blank reason omits `reason` field from payload
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Approved "Hoi An Lantern Bistro Group".',
    );
    expect(fetcher).toHaveBeenCalledWith(
      `/api/admin/providers/${pendingProfile.id}/decisions`,
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'X-Vivu-Request': '1' }),
        body: JSON.stringify({ expectedVersion: 1, action: 'APPROVE' }),
      }),
    );

    // Switch to Service Listings tab
    fireEvent.click(screen.getByRole('tab', { name: /Service Listings \(2\)/ }));
    expect(await screen.findByText('Lantern Cao Lau Kitchen')).toBeInTheDocument();
    expect(
      screen.getByText(/Parent business profile is PENDING\. Approve the business profile first/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/This listing is currently hidden\. Approving updates its content/),
    ).toBeInTheDocument();

    // Category-specific VND details and safe HTTPS photos render upfront
    expect(screen.getByText(/Cao lau dac biet/)).toBeInTheDocument();
    expect(screen.getByText(/1\.200\.000 VND/)).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: 'Lantern Cao Lau Kitchen' })).toHaveLength(1);

    // Approve the HIDDEN resubmitted hotel and verify preserved-HIDDEN confirmation
    const approveButtons = screen.getAllByRole('button', { name: 'Approve' });
    expect(approveButtons[0]).toBeDisabled();
    expect(approveButtons[1]).toBeEnabled();
    fireEvent.click(approveButtons[1]);
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Approved "Riverside Boutique Hotel". It remains hidden until restored.',
    );

    // Check Audit History tab
    fireEvent.click(screen.getByRole('tab', { name: /Audit History \(2\)/ }));
    expect(screen.getByText(/APPROVE · PROFILE/)).toBeInTheDocument();
    expect(screen.getByText(/APPROVE · LISTING/)).toBeInTheDocument();
  });

  it('handles 409 PARENT_PROFILE_NOT_APPROVED and 409 STALE_VERSION by reloading and preserving entered reason', async () => {
    let listingState: AdminServiceListing = {
      ...pendingRestaurant,
      providerProfileStatus: 'APPROVED',
      version: 1,
    };
    let postAttempt = 0;

    const fetcher = vi.fn(async (input: unknown, options: RequestInit = {}) => {
      const url = String(input);
      if (url.startsWith('/api/admin/providers?')) {
        return new Response(JSON.stringify({ page: 1, total: 0, items: [] }));
      }
      if (url.startsWith('/api/admin/services?')) {
        return new Response(JSON.stringify({ page: 1, total: 1, items: [listingState] }));
      }
      if (url.startsWith('/api/admin/reviews?')) {
        return new Response(JSON.stringify({ page: 1, total: 0, items: [] }));
      }
      if (
        url === `/api/admin/services/${pendingRestaurant.id}/decisions` &&
        options.method === 'POST'
      ) {
        postAttempt += 1;
        if (postAttempt === 1) {
          return new Response(
            JSON.stringify({
              code: 'PARENT_PROFILE_NOT_APPROVED',
              message: 'Cannot approve a service listing until its provider profile is approved.',
            }),
            { status: 409 },
          );
        }
        if (postAttempt === 2) {
          listingState = { ...listingState, version: 2 };
          return new Response(
            JSON.stringify({
              code: 'STALE_VERSION',
              message: 'The service listing has changed. Refresh before deciding.',
            }),
            { status: 409 },
          );
        }
        const body = JSON.parse(String(options.body));
        listingState = {
          ...listingState,
          status: 'REJECTED',
          version: 3,
          lastDecisionReason: body.reason,
        };
        return new Response(
          JSON.stringify({
            targetId: pendingRestaurant.id,
            version: 3,
            audit: {
              id: 'aud-retry-1',
              actorUserId: 'admin-1',
              targetType: 'LISTING',
              targetId: pendingRestaurant.id,
              targetVersion: body.expectedVersion,
              action: body.action,
              reason: body.reason,
              decidedAt: '2026-12-19T01:10:00.000Z',
              previousState: 'PENDING',
              resultingState: 'REJECTED',
            },
          }),
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal('fetch', fetcher);

    render(<AdminWorkspace isAdmin />);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Refresh queues' })).toBeEnabled(),
    );

    fireEvent.click(screen.getByRole('tab', { name: /Service Listings \(1\)/ }));
    expect(await screen.findByText('Lantern Cao Lau Kitchen')).toBeInTheDocument();

    const reasonInput = screen.getByLabelText(
      'Feedback note (optional for Approve, required for Reject)',
    );
    fireEvent.change(reasonInput, { target: { value: 'Incomplete menu pricing details' } });

    // Attempt 1: 409 PARENT_PROFILE_NOT_APPROVED preserves reason
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Approve the parent business profile before approving or restoring this listing/,
    );
    expect(reasonInput).toHaveValue('Incomplete menu pricing details');

    // Attempt 2: 409 STALE_VERSION reloads v2 and preserves reason
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/reloaded the latest details/);
    expect(reasonInput).toHaveValue('Incomplete menu pricing details');

    // Attempt 3: Retry Reject succeeds with expectedVersion: 2
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Rejected "Lantern Cao Lau Kitchen"',
    );
    expect(fetcher).toHaveBeenCalledWith(
      `/api/admin/services/${pendingRestaurant.id}/decisions`,
      expect.objectContaining({
        body: JSON.stringify({
          expectedVersion: 2,
          action: 'REJECT',
          reason: 'Incomplete menu pricing details',
        }),
      }),
    );
  });

  it('namespaces reason drafts across providers and services and ignores out-of-order responses', async () => {
    const sharedProvider: AdminProviderProfile = { ...pendingProfile, id: 'shared-id' };
    const sharedService: AdminServiceListing = { ...pendingRestaurant, id: 'shared-id' };

    let resolveSlowProviders!: (res: Response) => void;
    const slowProviders = new Promise<Response>((resolve) => {
      resolveSlowProviders = resolve;
    });

    vi.stubGlobal(
      'fetch',
      vi.fn((input: unknown) => {
        const url = String(input);
        if (url === '/api/admin/providers?page=1&pageSize=20') return slowProviders;
        if (url === '/api/admin/providers?page=1&pageSize=20&status=PENDING') {
          return Promise.resolve(
            new Response(JSON.stringify({ page: 1, total: 1, items: [sharedProvider] })),
          );
        }
        if (url.startsWith('/api/admin/services?')) {
          return Promise.resolve(
            new Response(JSON.stringify({ page: 1, total: 1, items: [sharedService] })),
          );
        }
        if (url.startsWith('/api/admin/reviews?')) {
          return Promise.resolve(new Response(JSON.stringify({ page: 1, total: 0, items: [] })));
        }
        return Promise.resolve(new Response(JSON.stringify({}), { status: 404 }));
      }),
    );

    render(<AdminWorkspace isAdmin />);

    // Change filter immediately before initial slow request settles
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'PENDING' },
    });
    expect(await screen.findByText('Hoi An Lantern Bistro Group')).toBeInTheDocument();

    // Resolve older slow request with different payload — must be ignored
    resolveSlowProviders(
      new Response(JSON.stringify({ page: 1, total: 1, items: [approvedProfile] })),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Refresh queues' })).toBeEnabled(),
    );
    expect(screen.getByText('Hoi An Lantern Bistro Group')).toBeInTheDocument();
    expect(screen.queryByText('Da Nang Riverside Stay')).not.toBeInTheDocument();

    // Verify namespaced reasons for same ID across tabs
    fireEvent.change(
      screen.getByLabelText('Feedback note (optional for Approve, required for Reject)'),
      { target: { value: 'Provider note only' } },
    );
    fireEvent.click(screen.getByRole('tab', { name: /Service Listings \(1\)/ }));
    const serviceInput = screen.getByLabelText(
      'Feedback note (optional for Approve, required for Reject)',
    );
    expect(serviceInput).toHaveValue('');
    fireEvent.change(serviceInput, { target: { value: 'Service note only' } });

    fireEvent.click(screen.getByRole('tab', { name: /Provider Applications \(1\)/ }));
    expect(
      screen.getByLabelText('Feedback note (optional for Approve, required for Reject)'),
    ).toHaveValue('Provider note only');
  });

  it('calls onExpired on 401 and surfaces 403 ADMIN_REQUIRED errors', async () => {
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

    const { unmount } = render(<AdminWorkspace isAdmin onExpired={onExpired} />);
    await waitFor(() => expect(onExpired).toHaveBeenCalledTimes(3));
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
    render(<AdminWorkspace isAdmin />);
    expect(
      await screen.findByText('Administrator permission is required to view this queue.'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Refresh queues' })).toBeEnabled(),
    );
  });

  it('filters services by visibility, steps back pagination when last page empties, recovers from load errors, handles 404/409, and disables cross-card actions while busy', async () => {
    const secondProfile: AdminProviderProfile = {
      ...pendingProfile,
      id: '55555555-5555-4555-8555-555555555555',
      businessName: 'Hue Imperial Kitchen',
    };
    let page2Emptied = false;
    let firstServiceLoadFailed = false;
    let resolveInFlight!: (res: Response) => void;
    const inFlightDecision = new Promise<Response>((resolve) => {
      resolveInFlight = resolve;
    });

    const fetcher = vi.fn(async (input: unknown, options: RequestInit = {}) => {
      const url = String(input);
      if (url === '/api/admin/providers?page=1&pageSize=20') {
        return new Response(
          JSON.stringify({
            page: 1,
            total: page2Emptied ? 20 : 21,
            items: [pendingProfile, secondProfile],
          }),
        );
      }
      if (url === '/api/admin/providers?page=2&pageSize=20') {
        return new Response(
          JSON.stringify({
            page: 2,
            total: page2Emptied ? 20 : 21,
            items: page2Emptied ? [] : [secondProfile],
          }),
        );
      }
      if (
        url === `/api/admin/providers/${pendingProfile.id}/decisions` &&
        options.method === 'POST'
      ) {
        return inFlightDecision;
      }
      if (
        url === `/api/admin/providers/${secondProfile.id}/decisions` &&
        options.method === 'POST'
      ) {
        page2Emptied = true;
        return new Response(
          JSON.stringify({
            targetId: secondProfile.id,
            version: 2,
            audit: {
              id: 'aud-p2',
              actorUserId: 'admin-1',
              targetType: 'PROFILE',
              targetId: secondProfile.id,
              targetVersion: 1,
              action: 'APPROVE',
              reason: null,
              decidedAt: '2026-12-29T01:00:00.000Z',
              previousState: 'PENDING',
              resultingState: 'APPROVED',
            },
          }),
        );
      }
      if (url === '/api/admin/services?page=1&pageSize=20') {
        if (!firstServiceLoadFailed) {
          firstServiceLoadFailed = true;
          return new Response(JSON.stringify({ message: 'Temporary service failure' }), {
            status: 500,
          });
        }
        return new Response(
          JSON.stringify({ page: 1, total: 2, items: [pendingRestaurant, pendingHiddenHotel] }),
        );
      }
      if (url === '/api/admin/services?page=1&pageSize=20&visibility=HIDDEN') {
        return new Response(JSON.stringify({ page: 1, total: 1, items: [pendingHiddenHotel] }));
      }
      if (url.startsWith('/api/admin/reviews?')) {
        return new Response(JSON.stringify({ page: 1, total: 0, items: [] }));
      }
      if (
        url === `/api/admin/services/${pendingHiddenHotel.id}/decisions` &&
        options.method === 'POST'
      ) {
        return new Response(
          JSON.stringify({ code: 'SERVICE_NOT_FOUND', message: 'Listing deleted.' }),
          { status: 404 },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal('fetch', fetcher);

    render(<AdminWorkspace isAdmin />);
    expect(await screen.findByText('Hoi An Lantern Bistro Group')).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 2 · 21 total')).toBeInTheDocument();

    // While first provider decision is in flight, ALL Approve/Reject buttons across cards are disabled
    const approveButtons = screen.getAllByRole('button', { name: 'Approve' });
    fireEvent.click(approveButtons[0]);
    await waitFor(() => {
      for (const btn of screen.getAllByRole('button', { name: /Approve|Reject|Saving/ })) {
        expect(btn).toBeDisabled();
      }
    });
    resolveInFlight(
      new Response(
        JSON.stringify({
          code: 'INVALID_STATE_TRANSITION',
          message: 'Only pending provider profiles can be approved or rejected.',
        }),
        { status: 409 },
      ),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/changed state/);

    // Go to Page 2 and approve its only item -> steps back cleanly to Page 1 (20 total)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Page 2 of 2 · 21 total')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByText('Hoi An Lantern Bistro Group')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Provider Applications (20)' })).toBeInTheDocument();
    expect(screen.queryByText(/Page 2 of/)).not.toBeInTheDocument();

    // Service Listings tab: visibility filter works, 404 handled
    fireEvent.click(screen.getByRole('tab', { name: /Service Listings/ }));
    expect(await screen.findByText('Lantern Cao Lau Kitchen')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Visibility'), {
      target: { value: 'HIDDEN' },
    });
    expect(await screen.findByText('Riverside Boutique Hotel')).toBeInTheDocument();
    expect(screen.queryByText('Lantern Cao Lau Kitchen')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Listing deleted.');
  });

  it('unifies listing approval and hide/restore moderation in a single Service Listings tab and records unified Audit History', async () => {
    let listingStatus: 'PENDING' | 'APPROVED' = 'PENDING';
    let listingVisibility: 'VISIBLE' | 'HIDDEN' = 'VISIBLE';
    let listingVersion = 1;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, options: RequestInit = {}) => {
        const url = String(input);
        if (url.startsWith('/api/trips')) {
          return new Response(JSON.stringify({ items: [] }));
        }
        if (url.startsWith('/api/admin/providers?')) {
          return new Response(JSON.stringify({ page: 1, total: 1, items: [pendingProfile] }));
        }
        if (url.startsWith('/api/admin/services?')) {
          return new Response(
            JSON.stringify({
              page: 1,
              total: 1,
              items: [
                {
                  ...pendingRestaurant,
                  providerProfileStatus: 'APPROVED',
                  parentApproved: true,
                  status: listingStatus,
                  visibility: listingVisibility,
                  discoveryRecordId: listingStatus === 'APPROVED' ? 'rec-1' : null,
                  version: listingVersion,
                },
              ],
            }),
          );
        }
        if (url.startsWith('/api/admin/reviews?')) {
          return new Response(JSON.stringify({ page: 1, total: 0, items: [] }));
        }
        if (
          url === `/api/admin/services/${pendingRestaurant.id}/decisions` &&
          options.method === 'POST'
        ) {
          listingStatus = 'APPROVED';
          listingVersion = 2;
          return new Response(
            JSON.stringify({
              targetId: pendingRestaurant.id,
              version: 2,
              audit: {
                id: 'aud-cross-1',
                actorUserId: 'a1',
                targetType: 'LISTING',
                targetId: pendingRestaurant.id,
                targetVersion: 1,
                action: 'APPROVE',
                reason: null,
                decidedAt: '2026-12-29T07:00:00.000Z',
                previousState: 'PENDING',
                resultingState: 'APPROVED',
              },
            }),
          );
        }
        if (
          url === `/api/admin/services/${pendingRestaurant.id}/moderation` &&
          options.method === 'POST'
        ) {
          const body = JSON.parse(String(options.body));
          listingVisibility = body.action === 'HIDE' ? 'HIDDEN' : 'VISIBLE';
          listingVersion += 1;
          return new Response(
            JSON.stringify({
              targetId: pendingRestaurant.id,
              version: listingVersion,
              audit: {
                id: 'aud-cross-2',
                actorUserId: 'a1',
                targetType: 'LISTING',
                targetId: pendingRestaurant.id,
                targetVersion: body.expectedVersion,
                action: body.action,
                reason: body.reason,
                decidedAt: '2026-12-29T07:05:00.000Z',
                previousState: 'VISIBLE',
                resultingState: listingVisibility,
              },
            }),
          );
        }
        return new Response(JSON.stringify({}), { status: 404 });
      }),
    );

    render(
      <Trips
        user={{ id: 'a1', email: 'a@example.com', displayName: 'Admin', role: 'ADMIN' }}
        onExpired={vi.fn()}
      />,
    );
    await screen.findByRole('heading', { name: 'My Trips' });
    fireEvent.click(screen.getByRole('button', { name: 'Management' }));
    expect(await screen.findByText('Hoi An Lantern Bistro Group')).toBeInTheDocument();

    // Draft a note on Provider Applications, then switch to unified Service Listings
    fireEvent.change(
      screen.getByLabelText('Feedback note (optional for Approve, required for Reject)'),
      { target: { value: 'Preserved provider note' } },
    );
    fireEvent.click(screen.getByRole('tab', { name: /Service Listings \(1\)/ }));
    expect(await screen.findByText('Lantern Cao Lau Kitchen')).toBeInTheDocument();

    // Approve immediately unlocks Hide listing right on the same card without switching tabs
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Approved "Lantern Cao Lau Kitchen" for public discovery.',
    );
    const hideBtn = await screen.findByRole('button', { name: 'Hide listing' });
    fireEvent.change(screen.getByLabelText('Moderation reason (required)'), {
      target: { value: 'Temporarily closed for renovation' },
    });
    fireEvent.click(hideBtn);
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Hidden "Lantern Cao Lau Kitchen" from public discovery.',
    );

    // Unified Audit History shows both approval and moderation actions
    fireEvent.click(screen.getByRole('tab', { name: /Audit History \(2\)/ }));
    expect(screen.getByText(/HIDE · LISTING/)).toBeInTheDocument();
    expect(screen.getByText(/APPROVE · LISTING/)).toBeInTheDocument();

    // Switch back to Provider Applications: draft note is preserved
    fireEvent.click(screen.getByRole('tab', { name: /Provider Applications \(1\)/ }));
    expect(
      screen.getByLabelText('Feedback note (optional for Approve, required for Reject)'),
    ).toHaveValue('Preserved provider note');
  });

  it('refreshes Service Listings automatically after approving a pending Provider profile', async () => {
    let profileStatus: 'PENDING' | 'APPROVED' = 'PENDING';

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, options: RequestInit = {}) => {
        const url = String(input);
        if (url.startsWith('/api/admin/providers?')) {
          return Response.json({
            page: 1,
            total: 1,
            items: [{ ...pendingProfile, status: profileStatus }],
          });
        }
        if (url.startsWith('/api/admin/services?')) {
          return Response.json({
            page: 1,
            total: 1,
            items: [
              {
                ...pendingRestaurant,
                providerProfileStatus: profileStatus,
                parentApproved: profileStatus === 'APPROVED',
              },
            ],
          });
        }
        if (url.startsWith('/api/admin/reviews?')) {
          return Response.json({ page: 1, total: 0, items: [] });
        }
        if (
          url === `/api/admin/providers/${pendingProfile.id}/decisions` &&
          options.method === 'POST'
        ) {
          profileStatus = 'APPROVED';
          return Response.json({
            targetId: pendingProfile.id,
            version: 2,
            audit: {
              id: 'aud-prov-auto',
              actorUserId: 'a1',
              targetType: 'PROFILE',
              targetId: pendingProfile.id,
              targetVersion: 1,
              action: 'APPROVE',
              reason: null,
              decidedAt: '2026-12-31T10:00:00.000Z',
              previousState: 'PENDING',
              resultingState: 'APPROVED',
            },
          });
        }
        return new Response('{}', { status: 404 });
      }),
    );

    render(<AdminWorkspace isAdmin />);
    expect(await screen.findByText('Hoi An Lantern Bistro Group')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Approved "Hoi An Lantern Bistro Group".',
    );

    // Switching to Service Listings immediately shows Approve enabled without manual Refresh
    fireEvent.click(screen.getByRole('tab', { name: /Service Listings \(1\)/ }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled());
  });
});
