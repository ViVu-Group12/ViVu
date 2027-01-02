import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
  destination: 'Đà Nẵng',
  startDate: '2099-12-01',
  endDate: '2099-12-03',
  timezone: 'Asia/Ho_Chi_Minh',
  version: 0,
  role: 'OWNER',
  memberCount: 1,
  activityCount: 0,
};

const catalogPlaceId = 'c33a0000-0000-4000-8000-000000000002';

function makeFetchMock(pendingSearch?: Promise<void>) {
  return vi.fn(async (input: string, init?: RequestInit) => {
    if (input.includes('/itinerary')) {
      return Response.json({
        ...trip,
        days: [1, 2, 3].map((index) => ({
          id: `day-${index}`,
          date: `2099-12-0${index}`,
          itineraryVersion: 0,
          activities: [],
        })),
      });
    }
    if (input.includes('/v1/discovery/regions')) {
      return Response.json({ items: ['Đà Nẵng', 'Hội An'] });
    }
    if (input.includes('/v1/discovery/records')) {
      return Response.json({
        items: [
          {
            id: catalogPlaceId,
            kind: 'DESTINATION',
            name: 'Bảo tàng Mỹ thuật Đà Nẵng',
            region: 'Đà Nẵng',
            address: '78 Lê Duẩn, Hải Châu, Đà Nẵng',
            lat: 16.0711,
            lng: 108.2177,
            indicativePrice: '20000',
            rating: null,
            updatedAt: null,
            websiteUrl: null,
            phone: null,
            evidence: [],
          },
        ],
        total: 1,
      });
    }
    if (input.includes(`/v1/discovery/records/${catalogPlaceId}`)) {
      return Response.json({
        id: catalogPlaceId,
        kind: 'DESTINATION',
        name: 'Bảo tàng Mỹ thuật Đà Nẵng',
        region: 'Đà Nẵng',
        address: '78 Lê Duẩn, Hải Châu, Đà Nẵng',
        lat: 16.0711,
        lng: 108.2177,
        indicativePrice: '20000',
        rating: null,
        updatedAt: null,
        websiteUrl: null,
        phone: null,
        evidence: [],
      });
    }
    if (input.includes('/api/discovery/search')) {
      if (pendingSearch) await pendingSearch;
      const body = JSON.parse(String(init?.body ?? '{}'));
      if (String(body.query ?? '').includes('Thời tiết')) {
        return Response.json({
          status: 'information',
          interpretedFilters: { region: 'Đà Nẵng' },
          requiresClarification: false,
          clarificationQuestion: null,
          warnings: [],
          blocks: [
            {
              type: 'answer',
              text: 'Tháng 5 ở Đà Nẵng thường nắng ráo, phù hợp đi biển và tham quan ngoài trời.',
            },
          ],
          items: [],
        });
      }
      return Response.json({
        status: 'results',
        interpretedFilters: { region: 'Đà Nẵng', kind: 'DESTINATION' },
        requiresClarification: false,
        clarificationQuestion: null,
        warnings: [],
        blocks: [{ type: 'places', ids: [catalogPlaceId] }],
        items: [
          {
            id: catalogPlaceId,
            kind: 'DESTINATION',
            name: 'Bảo tàng Mỹ thuật Đà Nẵng',
            region: 'Đà Nẵng',
            address: '78 Lê Duẩn, Hải Châu, Đà Nẵng',
            point: { lat: 16.0711, lng: 108.2177 },
            priceVnd: 20000,
            match: 'MATCH',
            unknown: [],
            evidence: [
              {
                sourceId: 'curated:fine-arts',
                title: 'Official catalog source',
                url: 'https://danangfantasticity.com',
              },
            ],
            mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Bao+tang+My+thuat',
          },
        ],
      });
    }
    return Response.json({ items: [trip] });
  });
}

describe('Issue #83 unified Trip Assistant across Recommended and Itinerary', () => {
  beforeEach(() => {
    history.replaceState(null, '', '/');
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('preserves an unscoped Explore draft when trips load late', async () => {
    history.replaceState(null, '', '#explore');
    let release!: () => void;
    let tripsLoaded = false;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    const fetcher = makeFetchMock();
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      if (url.endsWith('/trips')) {
        await pending;
        const response = await fetcher(url, init);
        tripsLoaded = true;
        return response;
      }
      return fetcher(url, init);
    });
    render(<Trips user={user} onExpired={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open Trip Assistant' }));
    fireEvent.change(screen.getByLabelText('Natural-language search'), {
      target: { value: 'Best beach?' },
    });
    release();
    await waitFor(() => expect(tripsLoaded).toBe(true));
    expect(screen.getByLabelText('Natural-language search')).toHaveValue('Best beach?');
    expect(sessionStorage.getItem('vivu.trip-assistant:' + user.id + ':explore')).toContain(
      'Best beach?',
    );
  });

  it('aborts a pending response on trip change and leaves the next chat untouched', async () => {
    let release!: () => void;
    const fetcher = makeFetchMock(
      new Promise<void>((resolve) => {
        release = resolve;
      }),
    );
    vi.stubGlobal('fetch', fetcher);
    history.replaceState(null, '', '#explore/' + trip.id);
    render(<Trips user={user} onExpired={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open Trip Assistant' }));
    fireEvent.change(screen.getByLabelText('Natural-language search'), {
      target: { value: 'museum' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
    const signal = fetcher.mock.calls.find(([url]) => url.includes('/discovery/search'))?.[1]
      ?.signal;
    history.replaceState(null, '', '#explore/33333333-3333-4333-8333-333333333333');
    fireEvent(window, new Event('hashchange'));
    await waitFor(() => expect(signal?.aborted).toBe(true));
    release();
    await waitFor(() => expect(screen.getByLabelText('Natural-language search')).toHaveValue(''));
    expect(screen.queryByText('View in Recommended')).toBeNull();
  });

  it.each(['VIEWER', 'OWNER'])(
    'keeps narrow chat open for a rejected %s suggestion',
    async (role) => {
      vi.stubGlobal('innerWidth', 1024);
      const confirm = vi.fn(() => false);
      vi.stubGlobal('confirm', confirm);
      const fetcher = makeFetchMock();
      vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
        const response = await fetcher(url, init);
        return url.includes('/itinerary')
          ? Response.json({ ...(await response.json()), role })
          : response;
      });
      history.replaceState(null, '', '#trip/' + trip.id);
      render(<Trips user={user} onExpired={vi.fn()} />);
      await screen.findByRole('heading', { name: 'A day full of possibilities' });
      if (role === 'OWNER') {
        fireEvent.click(screen.getByRole('button', { name: '+ Add Activity' }));
        fireEvent.change(screen.getByLabelText('Activity name'), { target: { value: 'My draft' } });
      }
      fireEvent.click(screen.getByRole('button', { name: 'Open Trip Assistant' }));
      fireEvent.change(screen.getByLabelText('Natural-language search'), {
        target: { value: 'museum' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Add to itinerary' }));
      expect(screen.getByRole('complementary', { name: 'Trip Assistant' })).toBeVisible();
      if (role === 'OWNER') {
        expect(confirm).toHaveBeenCalledTimes(1);
        expect(screen.getByLabelText('Activity name')).toHaveValue('My draft');
        confirm.mockReturnValue(true);
        fireEvent.click(screen.getByRole('button', { name: 'Add to itinerary' }));
        expect(screen.getByRole('button', { name: 'Open Trip Assistant' })).toBeVisible();
        expect(screen.getByLabelText('Activity name')).toHaveValue('Bảo tàng Mỹ thuật Đà Nẵng');
      } else {
        expect(screen.getByText(/This trip is read-only/)).toBeVisible();
        expect(screen.queryByLabelText('Activity name')).toBeNull();
      }
    },
  );

  it('preserves a follow-up typed while the previous answer is pending', async () => {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.stubGlobal('fetch', makeFetchMock(pending));
    render(<Trips user={user} onExpired={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Open Map' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open Trip Assistant' }));
    const chat = within(screen.getByRole('complementary', { name: 'Trip Assistant' }));
    const input = chat.getByLabelText('Natural-language search');
    const ask = chat.getByRole('button', { name: 'Ask' });
    fireEvent.change(input, { target: { value: 'Thời tiết tháng 5?' } });
    fireEvent.click(ask);
    expect(ask).toBeDisabled();
    fireEvent.change(input, { target: { value: 'What about June?' } });

    fireEvent.click(screen.getByRole('button', { name: 'Destinations' }));
    expect(screen.queryByRole('complementary', { name: 'Trip Assistant' })).toBeNull();
    release();
    await waitFor(() => expect(ask).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Open Trip Assistant' }));
    await chat.findByText(/Tháng 5 ở Đà Nẵng thường nắng ráo/);
    expect(input).toHaveValue('What about June?');
    expect(ask).toBeEnabled();

    fireEvent.click(ask);
    await chat.findByRole('heading', { name: 'Bảo tàng Mỹ thuật Đà Nẵng' });
    expect(input).toHaveValue('');
  });

  it('opens the shared assistant from My Trips and the trip form without submitting it', async () => {
    vi.stubGlobal('fetch', makeFetchMock());
    render(<Trips user={user} onExpired={vi.fn()} />);
    await screen.findByRole('button', { name: 'Open Map' });
    fireEvent.click(screen.getByRole('button', { name: 'Open Trip Assistant' }));
    fireEvent.change(screen.getByLabelText('Natural-language search'), {
      target: { value: 'A quiet café' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Minimize Trip Assistant' }));
    fireEvent.click(screen.getByRole('button', { name: '+ Plan New Trip' }));
    fireEvent.change(screen.getByLabelText('Group name'), { target: { value: 'Hà Nội' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Trip Assistant' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Natural-language search')).toHaveValue('A quiet café');
    expect(screen.getByLabelText('Group name')).toHaveValue('Hà Nội');
  });

  it('starts closed, preserves open/closed across Recommended <-> Itinerary, keeps chat history in sessionStorage across navigation/reload, isolates accounts, and clears on New conversation', async () => {
    vi.stubGlobal('fetch', makeFetchMock());
    const view = render(<Trips user={user} onExpired={vi.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Open Map' }));
    // Default closed on Recommended.
    expect(screen.getByRole('button', { name: 'Open Trip Assistant' })).toBeInTheDocument();
    expect(screen.queryByRole('complementary', { name: 'Trip Assistant' })).toBeNull();

    // Open assistant and ask a travel question.
    fireEvent.click(screen.getByRole('button', { name: 'Open Trip Assistant' }));
    const assistant = screen.getByRole('complementary', { name: 'Trip Assistant' });
    fireEvent.change(within(assistant).getByLabelText('Natural-language search'), {
      target: { value: 'Thời tiết Đà Nẵng tháng 5 thế nào?' },
    });
    fireEvent.click(within(assistant).getByRole('button', { name: 'Ask' }));
    await within(assistant).findByText(/Tháng 5 ở Đà Nẵng thường nắng ráo/);

    // Switch to Itinerary -> stays open with the exact same conversation.
    fireEvent.click(screen.getByRole('button', { name: 'Expand places panel' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Itinerary' }));
    await screen.findByRole('heading', { name: 'A day full of possibilities' });
    expect(screen.getByRole('complementary', { name: 'Trip Assistant' })).toBeVisible();
    expect(screen.getByRole('complementary', { name: 'Trip Assistant' })).toHaveTextContent(
      'Tháng 5 ở Đà Nẵng thường nắng ráo',
    );
    expect(screen.queryByText(/AI not connected yet/)).toBeNull();

    // Close on Itinerary and switch back to Recommended -> stays closed.
    fireEvent.click(screen.getByRole('button', { name: 'Close Trip Assistant' }));
    expect(screen.getByRole('button', { name: 'Open Trip Assistant' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Recommended' }));
    expect(screen.getByRole('main', { name: 'Explore map' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open Trip Assistant' })).toBeInTheDocument();

    // Re-open -> conversation is still preserved while staying inside Recommended/Itinerary.
    fireEvent.click(screen.getByRole('button', { name: 'Open Trip Assistant' }));
    expect(screen.getByRole('complementary', { name: 'Trip Assistant' })).toHaveTextContent(
      'Tháng 5 ở Đà Nẵng thường nắng ráo',
    );

    // The same chat and draft follow the traveler across tabs.
    const draft = screen.getByLabelText('Natural-language search');
    fireEvent.change(draft, { target: { value: 'What about July?' } });
    for (const name of ['Destinations', 'Travel Planner', 'Profile & settings', 'Explore']) {
      fireEvent.click(screen.getByRole('button', { name }));
      expect(screen.queryByRole('complementary', { name: 'Trip Assistant' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Open Trip Assistant' }));
      expect(screen.getAllByRole('complementary', { name: 'Trip Assistant' })).toHaveLength(1);
      expect(screen.getByLabelText('Natural-language search')).toHaveValue('What about July?');
      expect(screen.getByRole('complementary', { name: 'Trip Assistant' })).toHaveTextContent(
        'Tháng 5 ở Đà Nẵng thường nắng ráo',
      );
    }

    // Simulate browser reload on the same trip hash -> starts closed, history is still restored from sessionStorage.
    view.unmount();
    history.replaceState(null, '', `#explore/${trip.id}`);
    const reloaded = render(<Trips user={user} onExpired={vi.fn()} />);
    expect(await screen.findByRole('button', { name: 'Open Trip Assistant' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open Trip Assistant' }));
    expect(screen.getByRole('complementary', { name: 'Trip Assistant' })).toHaveTextContent(
      'Tháng 5 ở Đà Nẵng thường nắng ráo',
    );

    // A different signed-in account must never see another user's session chat.
    reloaded.unmount();
    const otherView = render(
      <Trips user={{ ...user, id: '99999999-9999-4999-8999-999999999999' }} onExpired={vi.fn()} />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Open Trip Assistant' }));
    expect(screen.getByRole('complementary', { name: 'Trip Assistant' })).not.toHaveTextContent(
      'Tháng 5 ở Đà Nẵng thường nắng ráo',
    );
    otherView.unmount();

    // Original user clicking New conversation explicitly clears stored chat history.
    render(<Trips user={user} onExpired={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Open Trip Assistant' }));
    expect(screen.getByRole('complementary', { name: 'Trip Assistant' })).toHaveTextContent(
      'Tháng 5 ở Đà Nẵng thường nắng ráo',
    );
    fireEvent.click(screen.getByRole('button', { name: 'New conversation' }));
    expect(screen.getByRole('complementary', { name: 'Trip Assistant' })).not.toHaveTextContent(
      'Tháng 5 ở Đà Nẵng thường nắng ráo',
    );
    expect(sessionStorage.getItem(`vivu.trip-assistant:${user.id}:${trip.id}`)).toBeNull();
  });

  it('keeps Q&A replies inside chat without overwriting Recommended catalog results, and makes search results clickable in both views', async () => {
    const fetchMock = makeFetchMock();
    vi.stubGlobal('fetch', fetchMock);
    render(<Trips user={user} onExpired={vi.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Open Map' }));
    fireEvent.click(screen.getByRole('button', { name: 'Expand places panel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Filters & place details' }));
    const panel = screen.getByRole('region', { name: 'Explore filters' });
    await within(panel).findByText('Showing 1 of 1 places');

    // Ask a general question -> answered in chat, Recommended keeps its catalog results.
    fireEvent.click(screen.getByRole('button', { name: 'Open Trip Assistant' }));
    const assistant = screen.getByRole('complementary', { name: 'Trip Assistant' });
    fireEvent.change(within(assistant).getByLabelText('Natural-language search'), {
      target: { value: 'Thời tiết Đà Nẵng tháng 5 thế nào?' },
    });
    fireEvent.click(within(assistant).getByRole('button', { name: 'Ask' }));
    await within(assistant).findByText(/Tháng 5 ở Đà Nẵng thường nắng ráo/);
    expect(within(panel).getByText('Showing 1 of 1 places')).toBeVisible();

    // Ask a place search -> only sync after choosing View in Recommended.
    fireEvent.change(within(assistant).getByLabelText('Natural-language search'), {
      target: { value: 'Tìm bảo tàng ở Đà Nẵng' },
    });
    fireEvent.click(within(assistant).getByRole('button', { name: 'Ask' }));
    await within(assistant).findByRole('heading', { name: 'Bảo tàng Mỹ thuật Đà Nẵng' });
    expect(within(panel).getByText('Showing 1 of 1 places')).toBeVisible();
    fireEvent.click(within(assistant).getByRole('button', { name: 'View in Recommended' }));
    await within(panel).findByText('Showing 1 search results');
    const launcher = screen.queryByRole('button', { name: 'Open Trip Assistant' });
    if (launcher) fireEvent.click(launcher);

    // Switch to Itinerary -> same search result card is clickable right inside chat and opens an unsaved Activity draft.
    fireEvent.click(within(panel).getByRole('tab', { name: 'Itinerary' }));
    await screen.findByRole('heading', { name: 'A day full of possibilities' });
    const itineraryAssistant = screen.getByRole('complementary', { name: 'Trip Assistant' });
    expect(
      within(itineraryAssistant).getByRole('button', { name: 'View in Recommended' }),
    ).toBeVisible();
    fireEvent.click(within(itineraryAssistant).getByRole('button', { name: 'Add to itinerary' }));
    expect(await screen.findByLabelText('Activity name')).toHaveValue('Bảo tàng Mỹ thuật Đà Nẵng');
    // Verify no activity was auto-saved.
    expect(
      fetchMock.mock.calls.filter(
        ([url, options]) => String(url).includes('/activities') && options?.method === 'POST',
      ),
    ).toHaveLength(0);

    // Re-open assistant if auto-minimized on narrow viewports (<1280px), verifying chat history stays intact.
    const reopen = screen.queryByRole('button', { name: 'Open Trip Assistant' });
    if (reopen) fireEvent.click(reopen);
    const activeAssistant = screen.getByRole('complementary', { name: 'Trip Assistant' });

    // Clicking View in Recommended respects unsaved draft guard.
    const confirmMock = vi.fn(() => false);
    vi.stubGlobal('confirm', confirmMock);
    fireEvent.click(within(activeAssistant).getByRole('button', { name: 'View in Recommended' }));
    expect(confirmMock).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Activity name')).toHaveValue('Bảo tàng Mỹ thuật Đà Nẵng');

    confirmMock.mockReturnValue(true);
    fireEvent.click(within(activeAssistant).getByRole('button', { name: 'View in Recommended' }));
    await waitFor(() =>
      expect(screen.getByRole('main', { name: 'Explore map' })).toBeInTheDocument(),
    );
    expect(await screen.findByText('Showing 1 search results')).toBeVisible();
  });

  it('ignores form submission while busy, preserves allergen filters across reload, minimizes on group navigation, and handles 401 session expiry', async () => {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    let fail401 = false;
    const searchCalls: Array<Record<string, unknown>> = [];
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input.includes('/api/discovery/search')) {
        searchCalls.push(JSON.parse(String(init?.body ?? '{}')));
        if (fail401) {
          return Response.json({ message: 'Session expired' }, { status: 401 });
        }
        if (searchCalls.length === 1) await pending;
        return Response.json({
          status: 'results',
          interpretedFilters: {
            region: 'Đà Nẵng',
            excludedAllergens: ['peanut'],
          },
          requiresClarification: false,
          clarificationQuestion: null,
          warnings: [],
          blocks: [{ type: 'places', ids: [catalogPlaceId] }],
          items: [
            {
              id: catalogPlaceId,
              kind: 'DESTINATION',
              name: 'Bảo tàng Mỹ thuật Đà Nẵng',
              region: 'Đà Nẵng',
              address: '78 Lê Duẩn, Hải Châu, Đà Nẵng',
              point: { lat: 16.0711, lng: 108.2177 },
              match: 'MATCH',
              unknown: [],
              evidence: [],
            },
          ],
        });
      }
      if (input.includes('/budget')) {
        return Response.json({ id: trip.id, budget: null, version: 0 });
      }
      if (input.includes('/participants') || input.includes('/members')) {
        return Response.json({ items: [] });
      }
      if (
        input.includes('/expenses') ||
        input.includes('/balances') ||
        input.includes('/invitations')
      ) {
        return Response.json({ page: 1, pageSize: 20, total: 0, items: [] });
      }
      return makeFetchMock()(input, init);
    });
    vi.stubGlobal('fetch', fetchMock);
    const onExpired = vi.fn();
    const view = render(<Trips user={user} onExpired={onExpired} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Open Map' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open Trip Assistant' }));
    const assistant = within(screen.getByRole('complementary', { name: 'Trip Assistant' }));
    const input = assistant.getByLabelText('Natural-language search');
    fireEvent.change(input, { target: { value: 'Da Nang food no peanuts' } });
    fireEvent.submit(input.closest('form')!);

    // Editing and pressing Enter (submitting form) while busy must NOT abort the in-flight request.
    fireEvent.change(input, { target: { value: 'Draft while loading' } });
    fireEvent.submit(input.closest('form')!);
    expect(searchCalls).toHaveLength(1);

    release();
    await assistant.findByRole('heading', { name: 'Bảo tàng Mỹ thuật Đà Nẵng' });
    expect(input).toHaveValue('Draft while loading');

    // Simulate page reload on the same trip hash -> persisted excludedAllergens MUST survive reload.
    view.unmount();
    history.replaceState(null, '', `#explore/${trip.id}`);
    const reloaded = render(<Trips user={user} onExpired={onExpired} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Open Trip Assistant' }));
    const reloadedChat = within(screen.getByRole('complementary', { name: 'Trip Assistant' }));
    expect(reloadedChat.queryByText('Editable filters')).toBeNull();
    expect(reloadedChat.getByText(/Excluded allergens: Peanut allergy/)).toBeVisible();
    const key = 'vivu.trip-assistant:' + user.id + ':' + trip.id;
    expect(JSON.parse(sessionStorage.getItem(key)!).filters.excludedAllergens).toEqual(['peanut']);

    // Opening Group & Expenses from Itinerary minimizes the assistant without losing its draft.
    fireEvent.click(screen.getByRole('button', { name: 'Expand places panel' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Itinerary' }));
    await screen.findByRole('heading', { name: 'A day full of possibilities' });
    expect(screen.getByRole('complementary', { name: 'Trip Assistant' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Da Nang escape · 3 Days' }));
    expect(await screen.findByRole('main', { name: 'Group and expenses' })).toBeVisible();
    expect(screen.queryByRole('complementary', { name: 'Trip Assistant' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open Trip Assistant' }));
    expect(screen.getByLabelText('Natural-language search')).toHaveValue('Draft while loading');
    fireEvent.click(screen.getByRole('button', { name: '← Back to Itinerary' }));
    await screen.findByRole('heading', { name: 'A day full of possibilities' });
    expect(screen.queryByRole('complementary', { name: 'Trip Assistant' })).toBeNull();

    // 401 session expiry from discovery search calls onExpired without recording a stale chat error turn.
    fail401 = true;
    fireEvent.click(screen.getByRole('button', { name: 'Open Trip Assistant' }));
    const expiredChat = within(screen.getByRole('complementary', { name: 'Trip Assistant' }));
    fireEvent.change(expiredChat.getByLabelText('Natural-language search'), {
      target: { value: 'Trigger 401' },
    });
    fireEvent.click(expiredChat.getByRole('button', { name: 'Ask' }));
    await waitFor(() => expect(onExpired).toHaveBeenCalledTimes(1));
    expect(searchCalls.at(-1)?.confirmedFilters).toMatchObject({ excludedAllergens: ['peanut'] });
    expect(expiredChat.queryByRole('alert')).toBeNull();
    reloaded.unmount();
  });

  it('opens Explore catalog with the destination query when falling back from PlaceDetail Search Explore', async () => {
    const fetcher = makeFetchMock();
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input.includes('/v1/discovery/records') && input.includes('q=')) {
        return Response.json({ items: [], total: 0 });
      }
      return fetcher(input, init);
    });
    vi.stubGlobal('fetch', fetchMock);
    history.replaceState(null, '', '#place/hoi-an');
    render(<Trips user={user} onExpired={vi.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: 'View Reviews' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Search Explore' }));

    const panel = await screen.findByRole('region', { name: 'Explore filters' });
    expect(within(panel).getByRole('searchbox', { name: 'Search places' })).toHaveValue(
      'Phố cổ Hội An',
    );
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([url]) =>
            String(url).includes('/v1/discovery/records?') &&
            String(url).includes('q=Ph%E1%BB%91+c%E1%BB%95+H%E1%BB%99i+An'),
        ),
      ).toBe(true),
    );
  });
});
