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
  it('loads live catalog places on Home, Destinations, and PlaceDetail with verified contacts and reviews', async () => {
    const chamMuseum = {
      id: 'c33a0000-0000-4000-8000-000000000001',
      kind: 'DESTINATION' as const,
      name: 'Bảo tàng Điêu khắc Chăm Đà Nẵng',
      region: 'Đà Nẵng',
      address: '2 đường 2 Tháng 9, Hải Châu, Đà Nẵng',
      lat: 16.060681,
      lng: 108.2235363,
      indicativePrice: '60000',
      rating: 4.5,
      updatedAt: '2026-01-21T17:00:00.000Z',
      websiteUrl: 'http://chammuseum.vn/en',
      phone: '+842363572935',
      evidence: [
        {
          sourceId: 'curated:cham-museum',
          url: 'https://danangfantasticity.com/vi/history/overview-da-nang-museum-of-cham-sculpture',
          observedAt: '2026-12-12T00:00:00.000Z',
        },
      ],
    };
    const hoiAnOldTown = {
      id: 'c33a0000-0000-4000-8000-000000000003',
      kind: 'DESTINATION' as const,
      name: 'Phố cổ Hội An',
      region: 'Hội An',
      address: 'Hội An, Đà Nẵng',
      lat: 15.879670539,
      lng: 108.33677077,
      indicativePrice: '80000',
      rating: null,
      updatedAt: null,
      websiteUrl: null,
      phone: null,
      evidence: [
        {
          sourceId: 'curated:hoi-an-old-town',
          url: 'https://hoianworldheritage.org.vn/vi/news/Du-lich-Hoi-An/cap-nhat-ve-tham-quan',
          observedAt: '2026-12-12T00:00:00.000Z',
        },
      ],
    };
    const catalog = [chamMuseum, hoiAnOldTown];
    const requests = vi.fn(async (input: unknown) => {
      const url = new URL(String(input), 'http://localhost');
      if (url.pathname === '/api/v1/discovery/regions') {
        return new Response(JSON.stringify({ items: ['Hội An', 'Đà Nẵng'] }), { status: 200 });
      }
      if (url.pathname === '/api/v1/discovery/records') {
        const q = (url.searchParams.get('q') ?? '').toLowerCase();
        const region = url.searchParams.get('region') ?? '';
        const filtered = catalog.filter(
          (item) =>
            (!region || item.region === region) &&
            (!q || `${item.name} ${item.region} ${item.address}`.toLowerCase().includes(q)),
        );
        return new Response(JSON.stringify({ items: filtered, total: filtered.length }), {
          status: 200,
        });
      }
      const contactMatch = /^\/api\/v1\/discovery\/([^/]+)\/contacts$/.exec(url.pathname);
      if (contactMatch) {
        const found = catalog.find((item) => item.id === contactMatch[1]);
        return new Response(
          JSON.stringify({
            recordId: found?.id ?? contactMatch[1],
            website: found?.websiteUrl ?? null,
            phone: found?.phone ?? null,
            evidence: found?.evidence ?? [],
          }),
          { status: 200 },
        );
      }
      const detailMatch = /^\/api\/v1\/discovery\/([^/]+)$/.exec(url.pathname);
      if (detailMatch) {
        const found = catalog.find((item) => item.id === detailMatch[1]);
        return new Response(JSON.stringify(found ?? { message: 'Not found' }), {
          status: found ? 200 : 404,
        });
      }
      if (url.pathname.endsWith('/reviews')) {
        return new Response(JSON.stringify({ reviews: [], count: 0, averageRating: null }), {
          status: 200,
        });
      }
      if (url.pathname.endsWith('/review-summary')) {
        return new Response(JSON.stringify({ status: 'EMPTY', claims: [] }), { status: 200 });
      }
      return new Response(JSON.stringify({ items: [trip] }), { status: 200 });
    });
    vi.stubGlobal('fetch', requests);

    setup();
    await screen.findByRole('heading', { name: 'Da Nang escape' });

    // Home Featured Destinations loads live catalog records with no Design example copy
    fireEvent.click(screen.getByRole('button', { name: 'ViVu' }));
    expect(await screen.findByText('Bảo tàng Điêu khắc Chăm Đà Nẵng')).toBeInTheDocument();
    expect(screen.getByText(/4\.5 · Đà Nẵng/)).toBeInTheDocument();
    expect(screen.getByText(/Unrated · Hội An/)).toBeInTheDocument();
    expect(screen.queryByText(/Design example/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Figma design preview/i)).not.toBeInTheDocument();

    // Destinations loads live catalog records and regions with no Figma preview banner
    fireEvent.click(screen.getByRole('button', { name: 'Destinations' }));
    expect(
      screen.getByRole('heading', { name: 'Curated Vietnam Destinations' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Bảo tàng Điêu khắc Chăm Đà Nẵng' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Figma design preview/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Đà Nẵng' }));
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Details' })).toHaveLength(1));

    // PlaceDetail loads verified contacts from /v1/discovery/:recordId/contacts and real reviews
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    expect(
      await screen.findByRole('heading', { name: 'Bảo tàng Điêu khắc Chăm Đà Nẵng' }),
    ).toBeInTheDocument();
    const websiteLink = await screen.findByRole('link', { name: 'Visit Website ↗' });
    expect(websiteLink).toHaveAttribute('href', 'http://chammuseum.vn/en');
    const phoneLink = screen.getByRole('link', { name: /Call Venue/ });
    expect(phoneLink).toHaveAttribute('href', 'tel:+842363572935');
    expect(screen.queryByRole('button', { name: 'Report Issue / Bug' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View Reviews' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Example rating/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Navigating to a place without verified contacts shows explicit empty-state text
    fireEvent.click(await screen.findByRole('button', { name: /Phố cổ Hội An/ }));
    expect(await screen.findByRole('heading', { name: 'Phố cổ Hội An' })).toBeInTheDocument();
    expect(await screen.findByText('No verified website available.')).toBeInTheDocument();
    expect(screen.getByText('No verified phone number available.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Visit Website ↗' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Call Venue/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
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
      'Trip created. To invite members, choose Open Map, expand the places panel, then select Itinerary and open Group.',
    );

    fireEvent.click(screen.getByLabelText('Actions for Da Nang escape'));
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(await screen.findByText(/After saving, choose Open Map/)).toHaveTextContent(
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
});
