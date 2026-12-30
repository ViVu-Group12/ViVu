import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Trips } from '../src/Trips';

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
  role: 'OWNER',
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
    expect(
      screen.queryByRole('combobox', { name: 'Search Vietnam places' }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Find places on map' }));
    expect(screen.getByRole('combobox', { name: 'Search Vietnam places' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Add Activity' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to day plan' }));
    expect(screen.getByRole('button', { name: '+ Add Activity' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open Trip Assistant' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Recommended' }));
    expect(screen.getByRole('main', { name: 'Explore map' })).toBeInTheDocument();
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
  it('makes later-sprint group actions clickable, explains them and restores focus', async () => {
    setup();
    await screen.findByRole('heading', { name: 'Da Nang escape' });
    const button = screen.getByRole('button', { name: 'Group & VND' });
    button.focus();
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(screen.getByRole('dialog')).toHaveTextContent('This feature is being worked on');
    expect(screen.getByRole('dialog')).toHaveTextContent('Sprint 3');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(button).toHaveFocus();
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
    expect(screen.getByText(/After creating your trip, choose Open Map/)).toHaveTextContent(
      'expand the places panel, then select Itinerary and open Group',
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
      'Trip created. To invite members, choose Open Map, expand the places panel, then select Itinerary and open Group.',
    );

    fireEvent.click(screen.getByLabelText('Actions for Da Nang escape'));
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByText(/After saving, choose Open Map/)).toHaveTextContent(
      'expand the places panel, then select Itinerary and open Group',
    );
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
});
