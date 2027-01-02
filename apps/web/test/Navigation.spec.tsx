import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Trips } from '../src/Trips';
import { MyTrips } from '../src/trips/MyTrips';
import { FeatureProvider } from '../src/trips/FeatureNotice';

const explorePanelCss = readFileSync(
  resolve(__dirname, '../src/explore/explore-panel.css'),
  'utf8',
);

const user = {
  id: '11111111-1111-4111-8111-111111111111',
  displayName: 'Lan Vu',
  email: 'traveler@example.com',
  role: 'TRAVELER' as const,
};
const trip = {
  id: '22222222-2222-4222-8222-222222222222',
  ownerId: user.id,
  title: 'Da Nang escape',
  destination: 'Da Nang',
  startDate: '2099-12-01',
  endDate: '2099-12-03',
  timezone: 'Asia/Ho_Chi_Minh',
  version: 0,
  role: 'OWNER' as const,
  memberCount: 1,
  activityCount: 0,
};
beforeEach(() => {
  history.replaceState(null, '', '/');
  sessionStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ items: [trip] }), { status: 200 })),
  );
});
function setup() {
  return render(<Trips user={user} onExpired={vi.fn()} />);
}
async function create() {
  await screen.findByRole('heading', { name: 'Da Nang escape' });
  fireEvent.click(screen.getByRole('button', { name: '+ Plan New Trip' }));
}
describe('Figma traveler button interactions', () => {
  it('returns from Itinerary to the same Recommended trip and guards an unsaved activity', async () => {
    const requests = vi.fn(
      async (input: unknown, _options?: RequestInit) =>
        new Response(
          JSON.stringify(
            String(input).endsWith('/itinerary')
              ? {
                  ...trip,
                  days: [1, 2, 3].map((index) => ({
                    id: `day-${index}`,
                    date: `2099-12-0${index}`,
                    itineraryVersion: 0,
                    activities: [],
                  })),
                }
              : { items: [trip] },
          ),
        ),
    );
    vi.stubGlobal('fetch', requests);
    setup();
    fireEvent.click(await screen.findByRole('button', { name: 'Open Map' }));
    fireEvent.click(screen.getByRole('button', { name: 'Expand places panel' }));
    expect(screen.getByRole('button', { name: 'Open Trip Assistant' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open Trip Assistant' }));
    fireEvent.change(screen.getByLabelText('Natural-language search'), {
      target: { value: 'Find museums for the evening' },
    });
    expect(screen.getByRole('complementary', { name: 'Trip Assistant' })).toHaveTextContent(
      'Search context from your Trip selection: Da Nang',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Minimize Trip Assistant' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open Trip Assistant' }));
    expect(screen.getByLabelText('Natural-language search')).toHaveValue(
      'Find museums for the evening',
    );
    const tripHeading = document.querySelector('.trip-map-heading')!.textContent;
    fireEvent.click(screen.getByRole('tab', { name: 'Itinerary' }));
    await screen.findByRole('heading', { name: 'A day full of possibilities' });
    expect(document.querySelector('.trip-map-heading')!.textContent).toBe(tripHeading);
    expect(screen.getByLabelText('Natural-language search')).toHaveValue(
      'Find museums for the evening',
    );
    expect(
      screen.queryByRole('combobox', { name: 'Search Vietnam places' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Find places on map' }));
    expect(screen.getByRole('combobox', { name: 'Search Vietnam places' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Add Activity' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to day plan' }));
    expect(screen.getByRole('button', { name: '+ Add Activity' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close Trip Assistant' }));
    expect(screen.getByRole('button', { name: 'Open Trip Assistant' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Recommended' }));
    expect(screen.getByRole('main', { name: 'Explore map' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open Trip Assistant' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Expand places panel' }));
    expect(screen.getByRole('heading', { name: trip.title })).toBeInTheDocument();
    expect(location.hash).toBe(`#explore/${trip.id}`);
    fireEvent.click(screen.getByRole('tab', { name: 'Itinerary' }));
    await screen.findByRole('heading', { name: 'A day full of possibilities' });
    fireEvent.click(screen.getByRole('button', { name: '+ Add Activity' }));
    fireEvent.change(screen.getByLabelText('Activity name'), {
      target: { value: 'Keep my draft' },
    });
    const confirm = vi.fn(() => false);
    vi.stubGlobal('confirm', confirm);
    fireEvent.click(screen.getByRole('tab', { name: 'Recommended' }));
    expect(screen.getByLabelText('Activity name')).toHaveValue('Keep my draft');
    expect(location.hash).toBe(`#trip/${trip.id}`);
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole('tab', { name: 'Recommended' }));
    expect(screen.getByRole('main', { name: 'Explore map' })).toBeInTheDocument();
    expect(location.hash).toBe(`#explore/${trip.id}`);
    expect(
      requests.mock.calls.every(([, options]) => !options?.method || options.method === 'GET'),
    ).toBe(true);
  });
  it('opens the selected trip in Explore from its Open Map button', async () => {
    setup();
    await screen.findByRole('heading', { name: 'Da Nang escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Open Map' }));
    expect(screen.getByRole('main', { name: 'Explore map' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Expand places panel' }));
    expect(screen.getByRole('heading', { name: 'Da Nang escape' })).toBeInTheDocument();
    expect(screen.queryByPlaceholderText('Filter example cards…')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Manual filters' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('searchbox', { name: 'Search Vietnam places' })).toHaveLength(1);
    for (const name of ['Destination', 'Local food', 'Restaurant', 'Hotel']) {
      expect(screen.getByRole('button', { name })).toBeEnabled();
    }
    const hotel = screen.getByRole('button', { name: 'Hotel' });
    fireEvent.click(hotel);
    expect(hotel).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(hotel);
    expect(hotel).toHaveAttribute('aria-pressed', 'false');
  });
  function mockGroupRequests(role: 'OWNER' | 'EDITOR' = 'OWNER') {
    const currentMemberId = role === 'OWNER' ? 'm-owner' : 'm-editor';
    const guest = {
      id: 'm-guest',
      tripId: trip.id,
      userId: 'guest',
      role: 'VIEWER',
      status: 'ACTIVE',
      displayName: 'Minh',
    };
    const requests = vi.fn(async (input: unknown, _options?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/itinerary'))
        return Response.json({
          ...trip,
          days: [{ id: 'day-1', date: trip.startDate, itineraryVersion: 0, activities: [] }],
        });
      if (url.endsWith('/members/m-guest') && _options?.method === 'PATCH') {
        return Response.json({ ...guest, role: 'EDITOR' });
      }
      if (url.endsWith(`/v1/trips/${trip.id}/members`)) {
        return new Response(
          JSON.stringify({
            items: [
              guest,
              {
                id: 'm-owner',
                tripId: trip.id,
                userId: user.id,
                role: 'OWNER',
                status: 'ACTIVE',
                displayName: user.displayName,
                email: user.email,
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.endsWith(`/v1/trips/${trip.id}/invitations`)) {
        return new Response(JSON.stringify({ items: [] }), { status: 200 });
      }
      if (url.endsWith(`/v1/trips/${trip.id}/budget`)) {
        return new Response(
          JSON.stringify({ id: trip.id, budget: null, totalSpent: '0', version: 0 }),
          { status: 200 },
        );
      }
      if (url.endsWith(`/v1/trips/${trip.id}/participants`)) {
        return new Response(
          JSON.stringify({
            currentMemberId,
            items: [
              { memberId: currentMemberId, role, active: true, displayName: user.displayName },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes(`/v1/trips/${trip.id}/expenses`)) {
        return new Response(JSON.stringify({ page: 1, pageSize: 20, total: 0, items: [] }), {
          status: 200,
        });
      }
      if (url.includes(`/v1/trips/${trip.id}/balances`)) {
        return new Response(
          JSON.stringify({
            page: 1,
            pageSize: 20,
            total: 1,
            groupNet: '0',
            items: [{ memberId: 'm-owner', paid: '0', allocated: '0', balance: '0' }],
          }),
          { status: 200 },
        );
      }
      if (url.endsWith(`/trips/${trip.id}`)) {
        return new Response(JSON.stringify(trip), { status: 200 });
      }
      return new Response(JSON.stringify({ items: [trip] }), { status: 200 });
    });
    vi.stubGlobal('fetch', requests);
    return requests;
  }

  it('opens the group from browser history while creating a trip', async () => {
    mockGroupRequests();
    setup();
    await create();
    expect(screen.getByRole('heading', { name: 'Create Travel Group' })).toBeVisible();
    history.pushState(null, '', '#group/' + trip.id);
    fireEvent(window, new HashChangeEvent('hashchange'));
    expect(
      await screen.findByRole('heading', { name: /Da Nang escape · Group & Expenses/ }),
    ).toBeVisible();
  });

  it('guards an activity draft on header entry and returns to the itinerary', async () => {
    mockGroupRequests();
    history.replaceState(null, '', '#trip/' + trip.id);
    setup();
    fireEvent.click(await screen.findByRole('button', { name: '+ Add Activity' }));
    fireEvent.change(screen.getByLabelText('Activity name'), { target: { value: 'Museum' } });
    const confirm = vi.fn(() => false);
    vi.stubGlobal('confirm', confirm);
    const pill = screen.getByRole('button', { name: 'Da Nang escape · 3 Days' });
    fireEvent.click(pill);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Activity name')).toHaveValue('Museum');
    expect(location.hash).toBe('#trip/' + trip.id);
    confirm.mockReturnValue(true);
    fireEvent.click(pill);
    expect(location.hash).toBe('#group/' + trip.id);
    fireEvent.click(await screen.findByRole('button', { name: '← Back to Itinerary' }));
    expect(location.hash).toBe('#trip/' + trip.id);
    expect(await screen.findByRole('button', { name: '+ Add Activity' })).toBeVisible();
  });

  it('returns to My Trips when a group opened from Itinerary becomes unavailable', async () => {
    const requests = mockGroupRequests();
    history.replaceState(null, '', '#trip/' + trip.id);
    setup();
    const pill = await screen.findByRole('button', { name: 'Da Nang escape · 3 Days' });
    await screen.findByRole('button', { name: '+ Add Activity' });
    requests.mockImplementation(async (input) =>
      String(input).endsWith('/trips/' + trip.id)
        ? Response.json({ message: 'No longer a member' }, { status: 404 })
        : Response.json({ items: [] }),
    );
    fireEvent.click(pill);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('No longer a member'));
    fireEvent.click(
      within(screen.getByRole('alert')).getByRole('button', { name: 'Back to My Trips' }),
    );
    expect(location.hash).toBe('');
    expect(await screen.findByRole('button', { name: '+ Plan New Trip' })).toBeVisible();
  });

  it.each([401, 404])('loads a group deep link and handles HTTP %i', async (status) => {
    history.replaceState(null, '', '#group/' + trip.id);
    const onExpired = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) =>
        String(input).endsWith('/trips/' + trip.id)
          ? Response.json({ message: 'Trip unavailable' }, { status })
          : Response.json({ items: [] }),
      ),
    );
    render(<Trips user={user} onExpired={onExpired} />);
    expect(screen.getByText('Loading travel group…')).toBeVisible();
    if (status === 401) {
      await waitFor(() => expect(onExpired).toHaveBeenCalledTimes(1));
    } else {
      expect(await screen.findByRole('alert')).toHaveTextContent('Trip unavailable');
      expect(onExpired).not.toHaveBeenCalled();
    }
  });

  it('shows Editor access without invitation or permission controls', async () => {
    const requests = mockGroupRequests('EDITOR');
    requests.mockResolvedValueOnce(
      Response.json({ items: [{ ...trip, ownerId: 'other', role: 'EDITOR' }] }),
    );
    setup();
    fireEvent.click(await screen.findByRole('button', { name: 'Manage Group' }));
    expect(await screen.findByText('Editor access')).toBeVisible();
    expect(screen.getByRole('note')).toHaveTextContent(
      /edit the itinerary and delete other members/,
    );
    expect(await screen.findByLabelText('Paid by')).toHaveValue(user.displayName);
    expect(screen.getByRole('button', { name: 'Add expense' })).toBeEnabled();
    expect(await screen.findByText('Minh')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Create Code' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Role for Minh')).not.toBeInTheDocument();
    expect(requests.mock.calls.some(([url]) => String(url).endsWith('/invitations'))).toBe(false);
  });

  it('clears expense and invitation drafts when switching groups', async () => {
    const second = { ...trip, id: '33333333-3333-4333-8333-333333333333', title: 'Hue' };
    const requests = mockGroupRequests();
    const respond = requests.getMockImplementation()!;
    requests.mockImplementation((input, options) =>
      String(input) === '/api/trips'
        ? Promise.resolve(Response.json({ items: [trip, second] }))
        : respond(String(input).replace(second.id, trip.id), options),
    );
    setup();
    const card = (await screen.findByRole('heading', { name: trip.title })).closest('article')!;
    fireEvent.click(within(card).getByRole('button', { name: 'Manage Group' }));
    fireEvent.change(await screen.findByLabelText('Description'), {
      target: { value: 'Private taxi' },
    });
    fireEvent.change(screen.getByLabelText('Traveler email'), {
      target: { value: 'guest@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Switch travel group'), {
      target: { value: second.id },
    });
    expect(await screen.findByRole('heading', { name: 'Hue · Group & Expenses' })).toBeVisible();
    expect(await screen.findByLabelText('Description')).toHaveValue('');
    expect(await screen.findByLabelText('Traveler email')).toHaveValue('');
  });

  it('reloads the expense panel after the Owner updates a member role', async () => {
    const requests = mockGroupRequests();
    setup();
    fireEvent.click(await screen.findByRole('button', { name: 'Manage Group' }));
    const role = await screen.findByLabelText('Role for Minh');
    await screen.findByText('No expenses recorded yet.');
    const expenseReads = () =>
      requests.mock.calls.filter(([url]) => String(url).includes('/expenses?')).length;
    const before = expenseReads();
    expect(before).toBeGreaterThan(0);
    fireEvent.change(role, { target: { value: 'EDITOR' } });
    expect(await screen.findByText('Updated member permissions to EDITOR.')).toBeVisible();
    await waitFor(() => expect(expenseReads()).toBeGreaterThan(before));
  });

  it('opens the live Group & Expenses workspace from the trip card and Edit Travel Group', async () => {
    mockGroupRequests();
    setup();
    await screen.findByRole('heading', { name: 'Da Nang escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Manage Group' }));
    expect(
      await screen.findByRole('heading', { name: 'Da Nang escape · Group & Expenses' }),
    ).toBeInTheDocument();
    expect(location.hash).toBe(`#group/${trip.id}`);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Create Code' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Trip budget and shared expenses' })).toBeVisible();

    // Issue #97: Edit Travel Group shortcut with unsaved-draft guard
    fireEvent.click(screen.getByRole('button', { name: '← Back to My Trips' }));
    await screen.findByRole('heading', { name: 'Da Nang escape' });
    fireEvent.click(screen.getByLabelText('Actions for Da Nang escape'));
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const shortcut = await screen.findByRole('button', { name: 'Manage Group & Expenses' });
    fireEvent.change(screen.getByLabelText('Group name', { exact: true }), {
      target: { value: 'Unsaved title' },
    });
    const confirm = vi.fn(() => false);
    vi.stubGlobal('confirm', confirm);
    fireEvent.click(screen.getByRole('button', { name: 'Da Nang escape · 3 Days' }));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Group name', { exact: true })).toHaveValue('Unsaved title');
    fireEvent.click(shortcut);
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText('Group name', { exact: true })).toHaveValue('Unsaved title');
    confirm.mockReturnValue(true);
    fireEvent.click(shortcut);
    expect(
      await screen.findByRole('heading', { name: 'Da Nang escape · Group & Expenses' }),
    ).toBeInTheDocument();
    expect(location.hash).toBe(`#group/${trip.id}`);
  });
  it('only offers group management on existing trip cards', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ items: [] }), { status: 200 })),
    );
    setup();
    await screen.findByRole('heading', { name: 'Your next adventure starts here' });
    expect(screen.queryByRole('button', { name: 'Manage Group' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start planning' }));
    expect(screen.getByRole('heading', { name: 'Create Travel Group' })).toBeInTheDocument();
  });
  it('opens destinations and a matching place detail without pretending the examples are live', async () => {
    setup();
    await screen.findByRole('heading', { name: 'Da Nang escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Destinations' }));
    expect(
      screen.getByRole('heading', { name: 'Curated Vietnam Destinations' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Figma design preview/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search destinations' }), {
      target: { value: 'Ha Long' },
    });
    expect(screen.getAllByRole('button', { name: 'Details' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    expect(screen.getByRole('heading', { name: 'Ha Long Bay' })).toBeInTheDocument();
  });
  it('shows the real profile from the header and returns to My Trips', async () => {
    setup();
    await screen.findByRole('heading', { name: 'Da Nang escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Profile & settings' }));
    expect(
      screen.getByRole('heading', { name: 'Account & Travel Preferences' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toHaveValue(user.email);
    fireEvent.click(screen.getByRole('button', { name: 'View My Trips (1)' }));
    expect(screen.getByRole('heading', { name: 'My Trips' })).toBeInTheDocument();
  });
  it('US013-AC05 guides owners to Group without collecting invitations or losing the draft', async () => {
    setup();
    await create();
    fireEvent.change(screen.getByLabelText('Group name', { exact: true }), {
      target: { value: 'My next trip' },
    });
    expect(screen.getByText(/After creating your trip, choose Manage Group/)).toHaveTextContent(
      'invite members by code and track VND expenses',
    );
    expect(screen.getByText(/Share the one-time code directly/)).toBeVisible();
    expect(screen.queryByLabelText('Invite email')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /invite/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Group name', { exact: true })).toHaveValue('My next trip');
    fireEvent.click(screen.getByRole('tab', { name: 'My Plans (1)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create Group & Import Plan' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Importing plans');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('US013-AC05 shows Group guidance after creating and when editing without sending invitation requests', async () => {
    const savedTrip = { ...trip, title: 'Hoi An lantern escape' };
    const requests = vi.fn(async (input: unknown, options: RequestInit = {}) => {
      const url = String(input);
      const method = options.method ?? 'GET';
      if (url.endsWith('/trips') && method === 'POST') {
        return new Response(JSON.stringify(savedTrip), { status: 201 });
      }
      if (url.endsWith(`/trips/${trip.id}`) && method === 'GET') {
        return new Response(JSON.stringify(trip), { status: 200 });
      }
      if (url.endsWith(`/trips/${trip.id}`) && method === 'PATCH') {
        return new Response(JSON.stringify({ ...savedTrip, version: 1 }), { status: 200 });
      }
      return new Response(JSON.stringify({ items: [trip] }), { status: 200 });
    });
    vi.stubGlobal('fetch', requests);
    setup();
    await create();
    fireEvent.change(screen.getByLabelText('Group name', { exact: true }), {
      target: { value: 'Hoi An lantern escape' },
    });
    fireEvent.change(screen.getByLabelText('Destination', { exact: true }), {
      target: { value: 'Hoi An' },
    });
    fireEvent.change(screen.getByLabelText('Start date', { exact: true }), {
      target: { value: '2099-12-01' },
    });
    fireEvent.change(screen.getByLabelText('End date', { exact: true }), {
      target: { value: '2099-12-03' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Group' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Trip created. Choose Manage Group on your trip card to invite members and track shared expenses.',
    );

    fireEvent.click(screen.getByLabelText('Actions for Da Nang escape'));
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(await screen.findByText(/Manage members, 6-character invitation codes/)).toBeVisible();
    expect(screen.getByText(/Share the one-time code directly/)).toBeVisible();
    expect(screen.getByText('Keep current members')).toBeVisible();
    expect(screen.queryByLabelText('Invite email')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /invite/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Group name', { exact: true }), {
      target: { value: 'Da Nang updated' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Trip updated. Your itinerary is ready.',
    );
    expect(requests.mock.calls.some(([url]) => String(url).includes('/invitations'))).toBe(false);
  });
  it('saves and restores a browser draft without writing a Trip', async () => {
    setup();
    await create();
    fireEvent.change(screen.getByLabelText('Group name', { exact: true }), {
      target: { value: 'Draft escape' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    expect(screen.getByRole('heading', { name: 'My Trips' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('this browser session');
    fireEvent.click(screen.getByRole('button', { name: '+ Plan New Trip' }));
    expect(screen.getByLabelText('Group name', { exact: true })).toHaveValue('Draft escape');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('does not restore another signed-in account’s draft', async () => {
    const view = setup();
    await create();
    fireEvent.change(screen.getByLabelText('Group name', { exact: true }), {
      target: { value: 'Private draft' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    view.unmount();
    render(
      <Trips user={{ ...user, id: '33333333-3333-4333-8333-333333333333' }} onExpired={vi.fn()} />,
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '+ Plan New Trip' })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: '+ Plan New Trip' }));
    expect(screen.getByLabelText('Group name', { exact: true })).toHaveValue('');
  });
  it('highlights the active trip card and Open Map button by activeTripId instead of list position', async () => {
    const secondTrip = {
      ...trip,
      id: '33333333-3333-4333-8333-333333333333',
      title: 'Hoi An getaway',
      destination: 'Hoi An',
    };
    const requests = vi.fn(
      async (_input: unknown, _options?: RequestInit) =>
        new Response(JSON.stringify({ items: [trip, secondTrip] }), { status: 200 }),
    );
    vi.stubGlobal('fetch', requests);
    setup();

    const firstHeading = await screen.findByRole('heading', { name: trip.title });
    const secondHeading = screen.getByRole('heading', { name: secondTrip.title });
    const firstCard = firstHeading.closest('article')!;
    const secondCard = secondHeading.closest('article')!;

    // Initial load without an activeTripId highlights neither card.
    expect(firstCard).not.toHaveClass('planner-trip-card--active');
    expect(secondCard).not.toHaveClass('planner-trip-card--active');
    expect(within(firstCard).getByRole('button', { name: 'Open Map' })).toHaveClass(
      'planner-primary',
    );
    expect(within(secondCard).getByRole('button', { name: 'Open Map' })).toHaveClass(
      'planner-primary',
    );

    // Opening the second trip highlights the second card (proving activeTripId, not i === 0).
    fireEvent.click(within(secondCard).getByRole('button', { name: 'Open Map' }));
    expect(screen.getByRole('main', { name: 'Explore map' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Travel Planner' }));

    const firstAfterSecond = screen.getByRole('heading', { name: trip.title }).closest('article')!;
    const secondAfterSecond = screen
      .getByRole('heading', { name: secondTrip.title })
      .closest('article')!;
    expect(firstAfterSecond).not.toHaveClass('planner-trip-card--active');
    expect(secondAfterSecond).toHaveClass('planner-trip-card--active');
    expect(within(firstAfterSecond).getByRole('button', { name: 'Open Map' })).toHaveClass(
      'planner-primary',
    );
    expect(within(firstAfterSecond).getByRole('button', { name: 'Open Map' })).not.toHaveClass(
      'planner-outline',
    );
    expect(within(secondAfterSecond).getByRole('button', { name: 'Open Map' })).toHaveClass(
      'planner-outline',
    );
    expect(within(secondAfterSecond).getByRole('button', { name: 'Open Map' })).not.toHaveClass(
      'planner-primary',
    );

    // Switching active trip to the first card moves the active highlight and button style.
    fireEvent.click(within(firstAfterSecond).getByRole('button', { name: 'Open Map' }));
    fireEvent.click(screen.getByRole('button', { name: 'Travel Planner' }));

    const firstAfterFirst = screen.getByRole('heading', { name: trip.title }).closest('article')!;
    const secondAfterFirst = screen
      .getByRole('heading', { name: secondTrip.title })
      .closest('article')!;
    expect(firstAfterFirst).toHaveClass('planner-trip-card--active');
    expect(secondAfterFirst).not.toHaveClass('planner-trip-card--active');
    expect(within(firstAfterFirst).getByRole('button', { name: 'Open Map' })).toHaveClass(
      'planner-outline',
    );
    expect(within(secondAfterFirst).getByRole('button', { name: 'Open Map' })).toHaveClass(
      'planner-primary',
    );
    expect(
      requests.mock.calls.every(([, options]) => !options?.method || options.method === 'GET'),
    ).toBe(true);
  });
  it('handles hash-initialized, missing, non-matching, and completed-tab activeTripId values safely', async () => {
    const secondTrip = {
      ...trip,
      id: '33333333-3333-4333-8333-333333333333',
      title: 'Hoi An getaway',
      destination: 'Hoi An',
    };
    const completedTrip = {
      ...trip,
      id: '44444444-4444-4444-8444-444444444444',
      title: 'Past Hue trip',
      destination: 'Hue',
      startDate: '2020-01-01',
      endDate: '2020-01-03',
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () => new Response(JSON.stringify({ items: [trip, secondTrip] }), { status: 200 }),
      ),
    );

    // Direct deep link to #explore/<id> sets activeTripId before returning to My Trips.
    history.replaceState(null, '', `/#explore/${secondTrip.id}`);
    const mounted = setup();
    expect(screen.getByRole('main', { name: 'Explore map' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Travel Planner' }));
    const secondCard = (await screen.findByRole('heading', { name: secondTrip.title })).closest(
      'article',
    )!;
    const firstCard = screen.getByRole('heading', { name: trip.title }).closest('article')!;
    expect(secondCard).toHaveClass('planner-trip-card--active');
    expect(within(secondCard).getByRole('button', { name: 'Open Map' })).toHaveClass(
      'planner-outline',
    );
    expect(firstCard).not.toHaveClass('planner-trip-card--active');
    expect(within(firstCard).getByRole('button', { name: 'Open Map' })).toHaveClass(
      'planner-primary',
    );
    expect(screen.getAllByRole('button', { name: 'Manage Group' })).toHaveLength(2);
    fireEvent.click(within(firstCard).getByRole('button', { name: 'Manage Group' }));
    expect(location.hash).toBe(`#group/${trip.id}`);
    const switcher = screen.getByRole('combobox', { name: 'Switch travel group' });
    expect(switcher).toHaveValue(trip.id);
    fireEvent.change(switcher, { target: { value: secondTrip.id } });
    expect(location.hash).toBe(`#group/${secondTrip.id}`);
    mounted.unmount();

    // Direct MyTrips boundary cases: omitted, null, empty, stale/unknown ID, and completed tab.
    const baseProps = {
      trips: [trip, completedTrip],
      user,
      busy: false,
      saving: false,
      error: '',
      notice: '',
      onNew: vi.fn(),
      onOpen: vi.fn(),
      onEdit: vi.fn(),
      onDelete: vi.fn(),
      onRefresh: vi.fn(),
      onManageGroup: vi.fn(),
    };
    const { rerender } = render(
      <FeatureProvider>
        <MyTrips {...baseProps} />
      </FeatureProvider>,
    );
    for (const candidate of [
      undefined,
      null,
      '',
      '99999999-9999-4999-8999-999999999999',
    ] as const) {
      rerender(
        <FeatureProvider>
          <MyTrips {...baseProps} activeTripId={candidate} />
        </FeatureProvider>,
      );
      const upcomingCard = screen.getByRole('heading', { name: trip.title }).closest('article')!;
      expect(upcomingCard).not.toHaveClass('planner-trip-card--active');
      expect(within(upcomingCard).getByRole('button', { name: 'Open Map' })).toHaveClass(
        'planner-primary',
      );
    }

    rerender(
      <FeatureProvider>
        <MyTrips {...baseProps} activeTripId={completedTrip.id} />
      </FeatureProvider>,
    );
    expect(screen.getByRole('heading', { name: trip.title }).closest('article')).not.toHaveClass(
      'planner-trip-card--active',
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Completed (1)' }));
    const completedCard = screen
      .getByRole('heading', { name: completedTrip.title })
      .closest('article')!;
    expect(completedCard).toHaveClass('planner-trip-card--active');
    expect(within(completedCard).getByRole('button', { name: 'Open Map' })).toHaveClass(
      'planner-outline',
    );
  });
  it('cycles Explore panel toggle stages and rotates the arrow icon for collapsed and search stages', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        const url = String(input);
        if (url.includes('/trips')) {
          return new Response(JSON.stringify({ items: [trip] }), { status: 200 });
        }
        return new Response(JSON.stringify({ items: [], total: 0 }), { status: 200 });
      }),
    );
    const style = document.createElement('style');
    style.textContent = explorePanelCss;
    document.head.appendChild(style);
    try {
      setup();
      fireEvent.click(await screen.findByRole('button', { name: 'Open Map' }));

      const collapsedToggle = screen.getByRole('button', { name: 'Expand places panel' });
      expect(collapsedToggle).toHaveClass('explore-expand-launcher', 'explore-stage-collapsed');
      expect(collapsedToggle).toHaveAttribute('aria-expanded', 'false');
      expect(getComputedStyle(collapsedToggle.querySelector('img')!).transform).toBe(
        'rotate(180deg)',
      );

      fireEvent.click(collapsedToggle);
      const searchToggle = screen.getByRole('button', { name: 'Filters & place details' });
      expect(searchToggle).toHaveClass('explore-expand-launcher', 'explore-stage-search');
      expect(searchToggle).not.toHaveClass('explore-stage-collapsed', 'explore-stage-catalog');
      expect(searchToggle).toHaveAttribute('aria-expanded', 'true');
      expect(getComputedStyle(searchToggle.querySelector('img')!).transform).toBe('rotate(180deg)');

      fireEvent.click(searchToggle);
      const catalogToggle = screen.getByRole('button', { name: 'Collapse places panel' });
      expect(catalogToggle).toHaveClass('explore-expand-launcher', 'explore-stage-catalog');
      expect(catalogToggle).not.toHaveClass('explore-stage-collapsed', 'explore-stage-search');
      expect(catalogToggle).toHaveAttribute('aria-expanded', 'true');
      expect(['', 'none']).toContain(
        getComputedStyle(catalogToggle.querySelector('img')!).transform,
      );
      await waitFor(() => expect(screen.queryByText(/Loading/i)).not.toBeInTheDocument());

      fireEvent.click(catalogToggle);
      const recollapsedToggle = screen.getByRole('button', { name: 'Expand places panel' });
      expect(recollapsedToggle).toHaveClass('explore-expand-launcher', 'explore-stage-collapsed');
      expect(recollapsedToggle).toHaveAttribute('aria-expanded', 'false');
      expect(getComputedStyle(recollapsedToggle.querySelector('img')!).transform).toBe(
        'rotate(180deg)',
      );
    } finally {
      style.remove();
    }
  });

  it('omits unbacked Saved Places placeholder controls across Home, MyTrips, Map Header, PlaceDetail, and Profile', async () => {
    setup();
    await screen.findByRole('heading', { name: 'Da Nang escape' });

    // MyTrips: no Saved Places tab or empty state.
    expect(screen.queryByRole('tab', { name: 'Saved Places' })).not.toBeInTheDocument();
    expect(screen.queryByText('Keep your favorite places close')).not.toBeInTheDocument();

    // Home: no heart Save buttons on Featured Destination cards.
    fireEvent.click(screen.getByRole('button', { name: 'ViVu' }));
    expect(screen.getByRole('heading', { name: /Discover the world/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Save / })).not.toBeInTheDocument();

    // PlaceDetail: no ♡ Save toolbar button.
    fireEvent.click(screen.getByRole('button', { name: /Explore more/i }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Details' })[0]);
    expect(screen.queryByRole('button', { name: /Save/i })).not.toBeInTheDocument();

    // Explore / TripMapHeader: no Saved tab.
    fireEvent.click(screen.getByRole('button', { name: /Back to Explore Map/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Expand places panel' }));
    expect(screen.queryByRole('tab', { name: 'Saved' })).not.toBeInTheDocument();

    // Profile: no static — Saved counter.
    fireEvent.click(screen.getByRole('button', { name: 'Profile & settings' }));
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('preserves selected Itinerary day per trip on Add to Trip, isolates trips, and falls back when a day is removed', async () => {
    const secondTrip = {
      ...trip,
      id: '33333333-3333-4333-8333-333333333333',
      title: 'Hoi An getaway',
      destination: 'Hoi An',
    };
    let trip1Shortened = false;
    const requests = vi.fn(async (input: unknown, _options?: RequestInit) => {
      const url = String(input);
      if (url.endsWith(`/trips/${trip.id}/itinerary`)) {
        const days = trip1Shortened
          ? [{ id: 't1-day-1', date: '2099-12-01', itineraryVersion: 0, activities: [] }]
          : [
              { id: 't1-day-1', date: '2099-12-01', itineraryVersion: 0, activities: [] },
              { id: 't1-day-2', date: '2099-12-02', itineraryVersion: 0, activities: [] },
            ];
        return new Response(JSON.stringify({ ...trip, role: 'OWNER', days }), { status: 200 });
      }
      if (url.endsWith(`/trips/${secondTrip.id}/itinerary`)) {
        return new Response(
          JSON.stringify({
            ...secondTrip,
            role: 'OWNER',
            days: [
              { id: 't2-day-1', date: '2099-12-01', itineraryVersion: 0, activities: [] },
              { id: 't2-day-2', date: '2099-12-02', itineraryVersion: 0, activities: [] },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes('/v1/discovery/records')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 'c33a0000-0000-4000-8000-000000000002',
                kind: 'DESTINATION',
                name: 'Marble Mountains',
                region: 'Da Nang',
                address: '81 Huyen Tran Cong Chua, Da Nang',
                lat: 16.0033,
                lng: 108.2634,
                indicativePrice: '40000',
                rating: null,
                updatedAt: null,
                websiteUrl: null,
                phone: null,
                evidence: [],
              },
            ],
            total: 1,
            page: 1,
            pageSize: 20,
          }),
          { status: 200 },
        );
      }
      if (url.includes('/v1/discovery/regions')) {
        return new Response(JSON.stringify({ items: ['Da Nang'] }), { status: 200 });
      }
      return new Response(JSON.stringify({ items: [trip, secondTrip] }), { status: 200 });
    });
    vi.stubGlobal('fetch', requests);

    setup();
    await screen.findByRole('heading', { name: 'Da Nang escape' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Open Map' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Expand places panel' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Itinerary' }));
    await screen.findByRole('heading', { name: 'A day full of possibilities' });

    // Switch to Day 2 on Trip 1.
    const day2Button = screen.getByRole('button', { name: /Day 2/ });
    fireEvent.click(day2Button);
    expect(day2Button).toHaveAttribute('aria-current', 'date');

    // Return to Recommended and click Add to Trip on a place card -> draft opens on Day 2 (no write yet).
    fireEvent.click(screen.getByRole('tab', { name: 'Recommended' }));
    fireEvent.click(screen.getByRole('button', { name: 'Expand places panel' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Add to Trip' })[0]);

    expect((await screen.findByLabelText('Activity name')) as HTMLInputElement).not.toHaveValue('');
    expect(screen.getByRole('button', { name: /Day 2/ })).toHaveAttribute('aria-current', 'date');
    expect(
      requests.mock.calls.every(([, options]) => !options?.method || options.method === 'GET'),
    ).toBe(true);

    // Discard draft, return to My Trips, open Trip 2 -> Trip 2 starts on its own Day 1.
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Travel Planner' }));
    await screen.findByRole('heading', { name: 'Hoi An getaway' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Open Map' })[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Expand places panel' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Itinerary' }));
    await screen.findByRole('heading', { name: 'A day full of possibilities' });
    expect(screen.getByRole('button', { name: /Day 1/ })).toHaveAttribute('aria-current', 'date');

    // Shorten Trip 1 so Day 2 no longer exists -> reopening Trip 1 safely falls back to Day 1.
    trip1Shortened = true;
    fireEvent.click(screen.getByRole('button', { name: 'Travel Planner' }));
    await screen.findByRole('heading', { name: 'Da Nang escape' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Open Map' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Expand places panel' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Itinerary' }));
    await screen.findByRole('heading', { name: 'A day full of possibilities' });
    expect(screen.getByRole('button', { name: /Day 1/ })).toHaveAttribute('aria-current', 'date');
  });
});
