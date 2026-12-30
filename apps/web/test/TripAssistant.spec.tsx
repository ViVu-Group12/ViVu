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

    release();
    await chat.findByText(/Tháng 5 ở Đà Nẵng thường nắng ráo/);
    expect(input).toHaveValue('What about June?');
    expect(ask).toBeEnabled();

    fireEvent.click(ask);
    await chat.findByRole('button', { name: 'Bảo tàng Mỹ thuật Đà Nẵng' });
    expect(input).toHaveValue('');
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

    // Navigate away to Destinations, then back to Explore -> resets open/closed to CLOSED, but keeps chat history in session.
    fireEvent.click(screen.getByRole('button', { name: 'Destinations' }));
    expect(screen.queryByRole('complementary', { name: 'Trip Assistant' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open Trip Assistant' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Explore' }));
    expect(screen.getByRole('button', { name: 'Open Trip Assistant' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open Trip Assistant' }));
    expect(screen.getByRole('complementary', { name: 'Trip Assistant' })).toHaveTextContent(
      'Tháng 5 ở Đà Nẵng thường nắng ráo',
    );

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

    // Ask a place search -> shows clickable result card in chat AND syncs Recommended.
    fireEvent.change(within(assistant).getByLabelText('Natural-language search'), {
      target: { value: 'Tìm bảo tàng ở Đà Nẵng' },
    });
    fireEvent.click(within(assistant).getByRole('button', { name: 'Ask' }));
    await within(assistant).findByRole('button', { name: 'Bảo tàng Mỹ thuật Đà Nẵng' });
    await within(panel).findByText('Showing 1 search results');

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
    expect(screen.getByRole('complementary', { name: 'Trip Assistant' })).toBeVisible();
  });
});
