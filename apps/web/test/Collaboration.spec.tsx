import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { JoinTripByCode } from '../src/collaboration/JoinTripByCode';
import { TripCollaborationPanel } from '../src/collaboration/TripCollaborationPanel';
import { Itinerary } from '../src/itinerary/Itinerary';
import { Trips } from '../src/Trips';

const TRIP_ID = '11111111-1111-4111-8111-111111111111';
const INVITE_ID = '22222222-2222-4222-8222-222222222222';
const RELOADED_INVITE_ID = '55555555-5555-4555-8555-555555555555';
const MEMBER_ID = '33333333-3333-4333-8333-333333333333';
const OWNER_MEMBER_ID = '44444444-4444-4444-8444-444444444444';

beforeEach(() => {
  history.replaceState(null, '', '/');
  vi.restoreAllMocks();
});

describe('Trip Collaboration UI (US013 & US014)', () => {
  it('accepts a whitespace-padded lowercase 6-character code, refreshes trips and shows persisted role and memberCount in My Trips', async () => {
    const joinedTrip = {
      id: TRIP_ID,
      ownerId: 'owner-user',
      title: 'Da Nang Group Escape',
      destination: 'Da Nang',
      startDate: '2099-12-01',
      endDate: '2099-12-04',
      timezone: 'Asia/Ho_Chi_Minh',
      version: 1,
      role: 'EDITOR',
      memberCount: 2,
    };
    let joined = false;

    const fetcher = vi.fn(async (input: unknown, options: RequestInit = {}) => {
      const url = String(input);
      if (url === '/api/v1/invitations/accept' && options.method === 'POST') {
        joined = true;
        return new Response(
          JSON.stringify({
            id: MEMBER_ID,
            tripId: TRIP_ID,
            userId: 'traveler-2',
            role: 'EDITOR',
            status: 'ACTIVE',
          }),
        );
      }
      if (url.startsWith('/api/trips')) {
        return new Response(JSON.stringify({ items: joined ? [joinedTrip] : [] }));
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal('fetch', fetcher);

    render(
      <Trips
        user={{
          id: 'traveler-2',
          email: 'guest@example.com',
          displayName: 'Guest',
          role: 'TRAVELER',
        }}
        onExpired={vi.fn()}
      />,
    );
    expect(await screen.findByRole('heading', { name: 'My Trips' })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Join with Code' })[0]);
    const input = screen.getByLabelText('Invitation code (6 characters)');

    // Rejects invalid code client-side without calling API
    fireEvent.change(input, { target: { value: 'ABCDEF' } });
    fireEvent.click(screen.getByRole('button', { name: 'Join Trip' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Enter a valid 6-character invitation code containing both letters and numbers.',
    );
    expect(fetcher).not.toHaveBeenCalledWith('/api/v1/invitations/accept', expect.anything());

    // Whitespace-padded lowercase alphanumeric paste is normalized cleanly
    fireEvent.change(input, { target: { value: '  a1b2c3  ' } });
    expect(input).toHaveValue('a1b2c3');
    fireEvent.click(screen.getByRole('button', { name: 'Join Trip' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Joined trip as Editor.');
    expect(
      await screen.findByRole('heading', { name: 'Da Nang Group Escape' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/2 Travelers · Editor/)).toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledWith(
      '/api/v1/invitations/accept',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'X-Vivu-Request': '1' }),
        body: JSON.stringify({ code: 'a1b2c3' }),
      }),
    );
  });

  it('handles 404, 429 Retry-After, 403, 401, loading state, and isolates post-accept refresh failures', async () => {
    const onExpired = vi.fn();
    let mode: '404' | '429' | '403' | '401' | '200' = '404';
    let resolveInFlight: ((value: Response) => void) | null = null;

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        if (mode === '404') {
          return new Response(JSON.stringify({ message: 'Invitation unavailable' }), {
            status: 404,
          });
        }
        if (mode === '429') {
          return new Response(JSON.stringify({ message: 'Too many requests' }), {
            status: 429,
            headers: { 'Retry-After': '45' },
          });
        }
        if (mode === '403') {
          return new Response(JSON.stringify({ message: 'A Traveler account is required' }), {
            status: 403,
          });
        }
        if (mode === '401') {
          return new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 });
        }
        return new Promise<Response>((resolve) => {
          resolveInFlight = resolve;
        });
      }),
    );

    const onJoined = vi.fn(async () => {
      throw new Error('Trips refresh failed');
    });
    render(<JoinTripByCode onJoined={onJoined} onExpired={onExpired} />);
    const input = screen.getByLabelText('Invitation code (6 characters)');
    fireEvent.change(input, { target: { value: 'A1B2C3' } });

    fireEvent.click(screen.getByRole('button', { name: 'Join Trip' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /unavailable, expired, revoked, already used/,
    );

    mode = '429';
    fireEvent.click(screen.getByRole('button', { name: 'Join Trip' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/45 seconds/);

    mode = '403';
    fireEvent.click(screen.getByRole('button', { name: 'Join Trip' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('A Traveler account is required');

    mode = '401';
    fireEvent.click(screen.getByRole('button', { name: 'Join Trip' }));
    await waitFor(() => expect(onExpired).toHaveBeenCalledTimes(1));

    // In-flight disabled state + post-accept refresh failure does NOT falsely claim code failed
    mode = '200';
    fireEvent.click(screen.getByRole('button', { name: 'Join Trip' }));
    const joiningBtn = await screen.findByRole('button', { name: 'Joining…' });
    expect(joiningBtn).toBeDisabled();
    expect(input).toBeDisabled();

    resolveInFlight!(
      new Response(
        JSON.stringify({
          id: MEMBER_ID,
          tripId: TRIP_ID,
          userId: 'traveler-2',
          role: 'VIEWER',
          status: 'ACTIVE',
        }),
      ),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(
      /Joined trip as Viewer, but your trip list could not be refreshed automatically/,
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('loads pending invitations and members, surfaces 400 fieldErrors, and creates/copies/revokes codes', async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const fetcher = vi.fn(async (input: unknown, options: RequestInit = {}) => {
      const url = String(input);
      const method = options.method ?? 'GET';
      if (url === `/api/v1/trips/${TRIP_ID}/members` && method === 'GET') {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: OWNER_MEMBER_ID,
                tripId: TRIP_ID,
                userId: 'owner-1',
                displayName: 'Minh Owner',
                email: 'owner@example.com',
                role: 'OWNER',
                status: 'ACTIVE',
              },
            ],
          }),
        );
      }
      if (url === `/api/v1/trips/${TRIP_ID}/invitations` && method === 'GET') {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: RELOADED_INVITE_ID,
                tripId: TRIP_ID,
                email: 'reloaded@example.com',
                role: 'VIEWER',
                expiresAt: '2026-12-27T00:00:00.000Z',
              },
            ],
          }),
        );
      }
      if (url === `/api/v1/trips/${TRIP_ID}/invitations` && method === 'POST') {
        const body = JSON.parse(String(options.body));
        if (body.email === 'foo@bar') {
          return new Response(
            JSON.stringify({
              code: 'VALIDATION_ERROR',
              message: 'Check the highlighted fields.',
              fieldErrors: { email: 'Enter a valid email address of at most 254 characters.' },
            }),
            { status: 400 },
          );
        }
        return new Response(
          JSON.stringify({
            id: INVITE_ID,
            tripId: TRIP_ID,
            email: 'companion@example.com',
            role: 'EDITOR',
            expiresAt: '2026-12-26T00:00:00.000Z',
            code: 'K9M4P2',
          }),
          { status: 201 },
        );
      }
      if (
        (url === `/api/v1/trips/${TRIP_ID}/invitations/${INVITE_ID}` ||
          url === `/api/v1/trips/${TRIP_ID}/invitations/${RELOADED_INVITE_ID}`) &&
        method === 'DELETE'
      ) {
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal('fetch', fetcher);

    render(<TripCollaborationPanel tripId={TRIP_ID} tripTitle="Hoi An" currentRole="OWNER" />);

    // Server-loaded pending invitation appears across reloads without needing a UUID input
    expect(await screen.findByText('reloaded@example.com')).toBeInTheDocument();
    expect(screen.queryByLabelText('Member ID')).not.toBeInTheDocument();

    // Server 400 fieldErrors are surfaced instead of generic "Check the highlighted fields."
    fireEvent.change(screen.getByLabelText('Traveler email'), {
      target: { value: 'foo@bar' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Code' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Enter a valid email address of at most 254 characters.',
    );

    // Valid invite creation, copy, and revocation
    fireEvent.change(screen.getByLabelText('Traveler email'), {
      target: { value: 'companion@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Code' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      /Invitation code created for companion@example.com/,
    );
    expect(screen.getAllByText('K9M4P2').length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getAllByRole('button', { name: 'Copy Code' })[0]);
    expect(await screen.findByRole('status')).toHaveTextContent('Copied invitation code K9M4P2');
    expect(writeText).toHaveBeenCalledWith('K9M4P2');

    fireEvent.click(screen.getAllByRole('button', { name: 'Revoke' })[0]);
    expect(await screen.findByRole('status')).toHaveTextContent('Invitation revoked.');
    expect(fetcher).toHaveBeenCalledWith(
      `/api/v1/trips/${TRIP_ID}/invitations/${INVITE_ID}`,
      expect.objectContaining({
        method: 'DELETE',
        headers: expect.objectContaining({ 'X-Vivu-Request': '1' }),
      }),
    );
  });

  it('requires confirmation before deactivating a member, cancels with zero API calls, and refreshes lists after removal', async () => {
    const onUpdated = vi.fn();
    let memberStatus: 'ACTIVE' | 'INACTIVE' = 'ACTIVE';
    let memberRole: 'EDITOR' | 'VIEWER' = 'EDITOR';
    let pendingCount = 1;

    const fetcher = vi.fn(async (input: unknown, options: RequestInit = {}) => {
      const url = String(input);
      const method = options.method ?? 'GET';
      if (url === `/api/v1/trips/${TRIP_ID}/members` && method === 'GET') {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: OWNER_MEMBER_ID,
                tripId: TRIP_ID,
                userId: 'owner-1',
                displayName: 'Minh Owner',
                email: 'owner@example.com',
                role: 'OWNER',
                status: 'ACTIVE',
              },
              {
                id: MEMBER_ID,
                tripId: TRIP_ID,
                userId: 'user-2',
                displayName: 'Lan Tran',
                email: 'lan@example.com',
                role: memberRole,
                status: memberStatus,
              },
            ],
          }),
        );
      }
      if (url === `/api/v1/trips/${TRIP_ID}/invitations` && method === 'GET') {
        return new Response(
          JSON.stringify({
            items: pendingCount
              ? [
                  {
                    id: RELOADED_INVITE_ID,
                    tripId: TRIP_ID,
                    email: 'lan@example.com',
                    role: 'VIEWER',
                    expiresAt: '2026-12-27T00:00:00.000Z',
                  },
                ]
              : [],
          }),
        );
      }
      if (url === `/api/v1/trips/${TRIP_ID}/members/${MEMBER_ID}` && method === 'PATCH') {
        const body = JSON.parse(String(options.body));
        memberRole = body.role;
        return new Response(
          JSON.stringify({
            id: MEMBER_ID,
            tripId: TRIP_ID,
            userId: 'user-2',
            role: body.role,
            status: 'ACTIVE',
          }),
        );
      }
      if (url === `/api/v1/trips/${TRIP_ID}/members/${MEMBER_ID}` && method === 'DELETE') {
        memberStatus = 'INACTIVE';
        pendingCount = 0;
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal('fetch', fetcher);

    render(
      <TripCollaborationPanel
        tripId={TRIP_ID}
        tripTitle="Hoi An"
        currentRole="OWNER"
        onUpdated={onUpdated}
      />,
    );

    expect(await screen.findByText('Lan Tran')).toBeInTheDocument();
    expect(screen.getByText('lan@example.com', { selector: 'strong' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Role for Lan Tran'), {
      target: { value: 'VIEWER' },
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Updated member permissions to VIEWER.',
    );
    expect(onUpdated).toHaveBeenCalledTimes(1);

    // Clicking Remove shows confirmation and does NOT immediately send DELETE
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(screen.getByRole('region', { name: 'Confirm removal of Lan Tran' })).toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalledWith(
      `/api/v1/trips/${TRIP_ID}/members/${MEMBER_ID}`,
      expect.objectContaining({ method: 'DELETE' }),
    );

    // Canceling closes prompt with zero DELETE calls
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(
      screen.queryByRole('region', { name: 'Confirm removal of Lan Tran' }),
    ).not.toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalledWith(
      `/api/v1/trips/${TRIP_ID}/members/${MEMBER_ID}`,
      expect.objectContaining({ method: 'DELETE' }),
    );

    // Confirming calls DELETE and refreshes both members and pending invitations
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Remove' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      /Member removed from active access/,
    );
    expect(await screen.findByText('VIEWER · INACTIVE')).toBeInTheDocument();
    expect(await screen.findByText('No active pending invitations.')).toBeInTheDocument();
  });

  it('hides Owner write controls for Viewer/Editor, never fetches invitations, and opens via Itinerary Group button', async () => {
    const fetcher = vi.fn(async (input: unknown) => {
      const url = String(input);
      if (url === `/api/trips/${TRIP_ID}/itinerary`) {
        return new Response(
          JSON.stringify({
            id: TRIP_ID,
            ownerId: 'owner-1',
            title: 'Hoi An',
            destination: 'Hoi An',
            startDate: '2099-12-01',
            endDate: '2099-12-01',
            timezone: 'Asia/Ho_Chi_Minh',
            version: 0,
            role: 'VIEWER',
            days: [
              {
                id: 'day-1',
                tripId: TRIP_ID,
                date: '2099-12-01',
                itineraryVersion: 0,
                activities: [],
              },
            ],
          }),
        );
      }
      if (url === `/api/v1/trips/${TRIP_ID}/members`) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: OWNER_MEMBER_ID,
                tripId: TRIP_ID,
                userId: 'owner-1',
                displayName: 'Minh Owner',
                role: 'OWNER',
                status: 'ACTIVE',
              },
              {
                id: MEMBER_ID,
                tripId: TRIP_ID,
                userId: 'user-2',
                displayName: 'Lan Tran',
                role: 'VIEWER',
                status: 'ACTIVE',
              },
            ],
          }),
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal('fetch', fetcher);

    render(<Itinerary tripId={TRIP_ID} onBack={vi.fn()} onExpired={vi.fn()} />);

    const groupButton = await screen.findByRole('button', { name: 'Group' });
    await waitFor(() => expect(groupButton).not.toBeDisabled());
    fireEvent.click(groupButton);

    expect(await screen.findByText(/read-only access/)).toBeInTheDocument();
    expect(await screen.findByText('Minh Owner')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create Code' })).not.toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalledWith(
      `/api/v1/trips/${TRIP_ID}/invitations`,
      expect.anything(),
    );
  });

  it('recovers from initial load failure via Retry', async () => {
    let failedOnce = false;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        const url = String(input);
        if (!failedOnce) {
          failedOnce = true;
          return new Response(JSON.stringify({ message: 'Temporary database error' }), {
            status: 503,
          });
        }
        if (url === `/api/v1/trips/${TRIP_ID}/members`) {
          return new Response(JSON.stringify({ items: [] }));
        }
        if (url === `/api/v1/trips/${TRIP_ID}/invitations`) {
          return new Response(JSON.stringify({ items: [] }));
        }
        return new Response(JSON.stringify({}), { status: 404 });
      }),
    );

    render(<TripCollaborationPanel tripId={TRIP_ID} tripTitle="Hoi An" currentRole="OWNER" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Temporary database error');

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No active pending invitations.')).toBeInTheDocument();
  });

  it('still renders active members when the invitations request fails for an Owner', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        const url = String(input);
        if (url === `/api/v1/trips/${TRIP_ID}/members`) {
          return new Response(
            JSON.stringify({
              items: [
                {
                  id: OWNER_MEMBER_ID,
                  tripId: TRIP_ID,
                  userId: 'provider-owner',
                  displayName: 'Provider Owner',
                  email: 'provider@example.com',
                  role: 'OWNER',
                  status: 'ACTIVE',
                },
              ],
            }),
          );
        }
        if (url === `/api/v1/trips/${TRIP_ID}/invitations`) {
          return new Response(JSON.stringify({ message: 'Invitations temporarily unavailable' }), {
            status: 500,
          });
        }
        return new Response(JSON.stringify({}), { status: 404 });
      }),
    );

    render(<TripCollaborationPanel tripId={TRIP_ID} tripTitle="Da Nang" currentRole="OWNER" />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Invitations temporarily unavailable',
    );
    expect(screen.getByText('Provider Owner')).toBeInTheDocument();
    expect(screen.getByText('provider@example.com')).toBeInTheDocument();
    expect(screen.queryByText(/No trip members found/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
