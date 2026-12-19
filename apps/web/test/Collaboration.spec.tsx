import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { JoinTripByCode } from '../src/collaboration/JoinTripByCode';
import { TripCollaborationPanel } from '../src/collaboration/TripCollaborationPanel';
import { Trips } from '../src/Trips';

const TRIP_ID = '11111111-1111-4111-8111-111111111111';
const INVITE_ID = '22222222-2222-4222-8222-222222222222';
const MEMBER_ID = '33333333-3333-4333-8333-333333333333';
const OWNER_MEMBER_ID = '44444444-4444-4444-8444-444444444444';

beforeEach(() => {
  history.replaceState(null, '', '/');
  vi.restoreAllMocks();
});

describe('Trip Collaboration UI (US013 & US014)', () => {
  it('accepts a lowercase 6-character code, refreshes trips and shows assigned role in My Trips', async () => {
    const joinedTrip = {
      id: TRIP_ID,
      ownerId: 'owner-user',
      title: 'Da Nang Group Escape',
      destination: 'Da Nang',
      startDate: '2099-12-01',
      endDate: '2099-12-04',
      timezone: 'Asia/Ho_Chi_Minh',
      version: 1,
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

    // Lowercase alphanumeric code works
    fireEvent.change(input, { target: { value: 'a1b2c3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Join Trip' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Joined trip as Editor.');
    expect(
      await screen.findByRole('heading', { name: 'Da Nang Group Escape' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Travelers · Editor/)).toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledWith(
      '/api/v1/invitations/accept',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'X-Vivu-Request': '1' }),
        body: JSON.stringify({ code: 'a1b2c3' }),
      }),
    );
  });

  it('handles 404 unavailable codes, 429 Retry-After throttling, and 401 session expiry', async () => {
    const onExpired = vi.fn();
    let mode: '404' | '429' | '401' = '404';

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
        return new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 });
      }),
    );

    render(<JoinTripByCode onJoined={vi.fn()} onExpired={onExpired} />);
    const input = screen.getByLabelText('Invitation code (6 characters)');
    fireEvent.change(input, { target: { value: 'A1B2C3' } });

    fireEvent.click(screen.getByRole('button', { name: 'Join Trip' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /unavailable, expired, revoked, already used/,
    );

    mode = '429';
    fireEvent.click(screen.getByRole('button', { name: 'Join Trip' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/45 seconds/);

    mode = '401';
    fireEvent.click(screen.getByRole('button', { name: 'Join Trip' }));
    await waitFor(() => expect(onExpired).toHaveBeenCalledTimes(1));
  });

  it('lets the Trip Owner create, copy, and revoke a 6-character invitation code', async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const fetcher = vi.fn(async (input: unknown, options: RequestInit = {}) => {
      const url = String(input);
      if (url === `/api/v1/trips/${TRIP_ID}/invitations` && options.method === 'POST') {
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
        url === `/api/v1/trips/${TRIP_ID}/invitations/${INVITE_ID}` &&
        options.method === 'DELETE'
      ) {
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal('fetch', fetcher);

    render(<TripCollaborationPanel tripId={TRIP_ID} tripTitle="Hoi An" currentRole="OWNER" />);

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

    fireEvent.click(screen.getByRole('button', { name: 'Revoke' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Invitation revoked.');
    expect(fetcher).toHaveBeenCalledWith(
      `/api/v1/trips/${TRIP_ID}/invitations/${INVITE_ID}`,
      expect.objectContaining({
        method: 'DELETE',
        headers: expect.objectContaining({ 'X-Vivu-Request': '1' }),
      }),
    );
  });

  it('lets the Trip Owner update member roles, deactivate members, and surfaces 409 owner-protection conflicts', async () => {
    const onUpdated = vi.fn();
    const fetcher = vi.fn(async (input: unknown, options: RequestInit = {}) => {
      const url = String(input);
      if (url === `/api/v1/trips/${TRIP_ID}/members/${MEMBER_ID}` && options.method === 'PATCH') {
        const body = JSON.parse(String(options.body));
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
      if (url === `/api/v1/trips/${TRIP_ID}/members/${MEMBER_ID}` && options.method === 'DELETE') {
        return new Response(null, { status: 204 });
      }
      if (
        url === `/api/v1/trips/${TRIP_ID}/members/${OWNER_MEMBER_ID}` &&
        options.method === 'DELETE'
      ) {
        return new Response(
          JSON.stringify({ message: 'The Trip Owner cannot be removed or demoted' }),
          { status: 409 },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal('fetch', fetcher);

    render(
      <TripCollaborationPanel
        tripId={TRIP_ID}
        tripTitle="Hoi An"
        currentRole="OWNER"
        initialMembers={[
          {
            id: MEMBER_ID,
            tripId: TRIP_ID,
            userId: 'user-2',
            displayName: 'Lan Tran',
            role: 'EDITOR',
            status: 'ACTIVE',
          },
        ]}
        onUpdated={onUpdated}
      />,
    );

    fireEvent.change(screen.getByLabelText('Role for Lan Tran'), {
      target: { value: 'VIEWER' },
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Updated member permissions to VIEWER.',
    );
    expect(onUpdated).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      /Member removed from active access/,
    );
    expect(screen.getByText('VIEWER · INACTIVE')).toBeInTheDocument();

    // Attempting to remove the sole Owner by ID surfaces the server 409 conflict
    fireEvent.change(screen.getByLabelText('Member ID'), {
      target: { value: OWNER_MEMBER_ID },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Remove Member' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The Trip Owner cannot be removed or demoted',
    );
  });

  it('hides Owner write controls for Viewer and Editor members', () => {
    const { rerender } = render(
      <TripCollaborationPanel tripId={TRIP_ID} tripTitle="Hoi An" currentRole="VIEWER" />,
    );
    expect(screen.getByText(/read-only access/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create Code' })).not.toBeInTheDocument();

    rerender(<TripCollaborationPanel tripId={TRIP_ID} tripTitle="Hoi An" currentRole="EDITOR" />);
    expect(screen.getByText(/As an Editor/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create Code' })).not.toBeInTheDocument();
  });
});
