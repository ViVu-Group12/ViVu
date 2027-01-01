import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Trips } from '../src/Trips';
import type { CatalogRecord } from '../src/trips/catalogDiscovery';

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

const catalogRecords: CatalogRecord[] = [
  {
    id: 'c33a0000-0000-4000-8000-000000000001',
    kind: 'DESTINATION',
    name: 'Bảo tàng Điêu khắc Chăm Đà Nẵng',
    region: 'Đà Nẵng',
    address: '2 đường 2 Tháng 9, Hải Châu, Đà Nẵng',
    lat: 16.060681,
    lng: 108.2235363,
    indicativePrice: '60000',
    rating: null,
    updatedAt: null,
    websiteUrl: 'http://chammuseum.vn/en',
    phone: '+842363572935',
    evidence: [
      {
        sourceId: 'curated:cham-museum',
        url: 'https://danangfantasticity.com/vi/history/overview-da-nang-museum-of-cham-sculpture',
        observedAt: '2026-12-12T00:00:00.000Z',
      },
    ],
  },
  {
    id: 'c33a0000-0000-4000-8000-000000000002',
    kind: 'DESTINATION',
    name: 'Bảo tàng Mỹ thuật Đà Nẵng',
    region: 'Đà Nẵng',
    address: '78 Lê Duẩn, Hải Châu, Đà Nẵng',
    lat: 16.071105277,
    lng: 108.21774788,
    indicativePrice: '20000',
    rating: null,
    updatedAt: '2026-01-22T00:00:00.000Z',
    websiteUrl: null,
    phone: null,
    evidence: [
      {
        sourceId: 'curated:da-nang-fine-arts-museum',
        url: 'https://danangfantasticity.com/en/discovery/plan-your-da-nang-journey-2026',
        observedAt: '2026-12-12T00:00:00.000Z',
      },
    ],
  },
  {
    id: 'c33a0000-0000-4000-8000-000000000003',
    kind: 'DESTINATION',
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
        url: 'https://hoianworldheritage.org.vn/',
        observedAt: '2026-12-12T00:00:00.000Z',
      },
    ],
  },
];

function stubCatalogFetch(options?: {
  records?: CatalogRecord[];
  contactsStatus?: number;
  recordsStatus?: number;
}) {
  const records = options?.records ?? catalogRecords;
  const fetchMock = vi.fn(async (input: unknown) => {
    const url = String(input);
    if (url.includes('/v1/discovery/regions')) {
      const regions = [...new Set(records.map((r) => r.region))];
      return new Response(JSON.stringify({ items: regions }), { status: 200 });
    }
    if (url.includes('/v1/discovery/records')) {
      if (options?.recordsStatus && options.recordsStatus >= 400) {
        return new Response(JSON.stringify({ message: 'Discovery error' }), {
          status: options.recordsStatus,
        });
      }
      const parsed = new URL(url, 'http://127.0.0.1');
      const region = parsed.searchParams.get('region') ?? '';
      const q = (parsed.searchParams.get('q') ?? '').toLowerCase();
      const pageSize = Number(parsed.searchParams.get('pageSize') ?? '12');
      const page = Number(parsed.searchParams.get('page') ?? '1');
      const filtered = records.filter(
        (item) =>
          (!region || item.region === region) &&
          (!q || `${item.name} ${item.region} ${item.address}`.toLowerCase().includes(q)),
      );
      const slice = filtered.slice((page - 1) * pageSize, page * pageSize);
      return new Response(
        JSON.stringify({ items: slice, total: filtered.length, page, pageSize }),
        { status: 200 },
      );
    }
    const contactMatch = /\/v1\/discovery\/([^/]+)\/contacts/.exec(url);
    if (contactMatch) {
      if (options?.contactsStatus && options.contactsStatus >= 400) {
        return new Response(JSON.stringify({ message: 'Contacts unavailable' }), {
          status: options.contactsStatus,
        });
      }
      const record = records.find((r) => r.id === contactMatch[1]);
      if (!record) return new Response(JSON.stringify({ message: 'Not found' }), { status: 404 });
      return new Response(
        JSON.stringify({
          recordId: record.id,
          website: record.websiteUrl,
          phone: record.phone,
          evidence: record.evidence,
        }),
        { status: 200 },
      );
    }
    const detailMatch = /\/v1\/discovery\/([^/?]+)$/.exec(url);
    if (detailMatch) {
      const record = records.find((r) => r.id === detailMatch[1]);
      if (!record) return new Response(JSON.stringify({ message: 'Not found' }), { status: 404 });
      return new Response(JSON.stringify(record), { status: 200 });
    }
    if (url.includes('/reviews')) {
      const recordId = /\/discovery\/([^/]+)\/reviews/.exec(url)?.[1];
      if (recordId === catalogRecords[0].id) {
        return new Response(
          JSON.stringify({
            reviews: [
              {
                id: 'rev-1',
                rating: 5,
                content: 'Incredible Cham sculptures and clean galleries.',
                submittedAt: '2026-12-20T00:00:00.000Z',
              },
            ],
            count: 1,
            averageRating: 5,
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ reviews: [], count: 0, averageRating: null }), {
        status: 200,
      });
    }
    if (url.endsWith('/itinerary')) {
      return new Response(
        JSON.stringify({
          ...trip,
          days: [
            { id: 'day-1', date: '2099-12-01', itineraryVersion: 0, activities: [] },
            { id: 'day-2', date: '2099-12-02', itineraryVersion: 0, activities: [] },
            { id: 'day-3', date: '2099-12-03', itineraryVersion: 0, activities: [] },
          ],
        }),
        { status: 200 },
      );
    }
    return new Response(JSON.stringify({ items: [trip] }), { status: 200 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

beforeEach(() => {
  history.replaceState(null, '', '/');
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('Live catalog discovery in Home, Destinations, and PlaceDetail', () => {
  it('renders live catalog records and real ratings on Home Featured Destinations without Design example copy', async () => {
    stubCatalogFetch();
    render(<Trips user={user} onExpired={vi.fn()} />);

    await screen.findByRole('heading', { name: trip.title });
    fireEvent.click(screen.getByRole('button', { name: 'ViVu' }));

    await screen.findByText('Bảo tàng Điêu khắc Chăm Đà Nẵng');
    expect(screen.getByText('Bảo tàng Mỹ thuật Đà Nẵng')).toBeInTheDocument();
    expect(screen.getByText('Phố cổ Hội An')).toBeInTheDocument();
    expect(screen.queryByText(/Design example/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Example rating/i)).not.toBeInTheDocument();
    expect(await screen.findByText(/5\.0 \(1 review\)/)).toBeInTheDocument();

    // Clicking a featured card opens PlaceDetail for that live catalog record.
    fireEvent.click(screen.getByText('Bảo tàng Điêu khắc Chăm Đà Nẵng'));
    expect(
      await screen.findByRole('heading', { name: 'Bảo tàng Điêu khắc Chăm Đà Nẵng' }),
    ).toBeInTheDocument();
  });

  it('shows empty and error retry states on Home Featured Destinations when catalog fails or is empty', async () => {
    stubCatalogFetch({ recordsStatus: 500 });
    const view = render(<Trips user={user} onExpired={vi.fn()} />);

    await screen.findByRole('heading', { name: trip.title });
    fireEvent.click(screen.getByRole('button', { name: 'ViVu' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load featured destinations.',
    );

    stubCatalogFetch({ records: [] });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No featured destinations available yet.')).toBeInTheDocument();
    view.unmount();
  });

  it('filters Destinations by live catalog regions and search query without Figma design preview notices', async () => {
    stubCatalogFetch();
    render(<Trips user={user} onExpired={vi.fn()} />);

    await screen.findByRole('heading', { name: trip.title });
    fireEvent.click(screen.getByRole('button', { name: 'Destinations' }));

    expect(
      await screen.findByRole('heading', { name: 'Bảo tàng Điêu khắc Chăm Đà Nẵng' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Showing 3 of 3 destinations')).toBeInTheDocument();
    expect(screen.queryByText(/Figma design preview/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Live discovery is being worked on/i)).not.toBeInTheDocument();

    // Filter by live region from /v1/discovery/regions.
    fireEvent.click(await screen.findByRole('button', { name: 'Hội An' }));
    await waitFor(() => expect(screen.getByText('Showing 1 of 1 destination')).toBeInTheDocument());
    expect(screen.getByRole('heading', { name: 'Phố cổ Hội An' })).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Bảo tàng Điêu khắc Chăm Đà Nẵng' }),
    ).not.toBeInTheDocument();

    // Search returning zero matches shows Clear filters.
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search destinations' }), {
      target: { value: 'Unknown spot' },
    });
    expect(
      await screen.findByRole('heading', { name: 'No destinations match' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(
      await screen.findByRole('heading', { name: 'Bảo tàng Điêu khắc Chăm Đà Nẵng' }),
    ).toBeInTheDocument();
  });

  it('wires Visit Website and Call Venue in PlaceDetail to /v1/discovery/:id/contacts and removes Sprint 3 placeholders', async () => {
    stubCatalogFetch();
    render(<Trips user={user} onExpired={vi.fn()} />);

    await screen.findByRole('heading', { name: trip.title });
    fireEvent.click(screen.getByRole('button', { name: 'Destinations' }));

    const chamCard = (
      await screen.findByRole('heading', { name: 'Bảo tàng Điêu khắc Chăm Đà Nẵng' })
    ).closest('article')!;
    fireEvent.click(within(chamCard).getByRole('button', { name: 'Details' }));

    expect(
      await screen.findByRole('heading', { name: 'Bảo tàng Điêu khắc Chăm Đà Nẵng' }),
    ).toBeInTheDocument();

    // Real verified contact links replace FeatureNotice modals.
    const websiteLink = await screen.findByRole('link', { name: 'Visit Website ↗' });
    expect(websiteLink).toHaveAttribute('href', 'http://chammuseum.vn/en');
    expect(websiteLink).toHaveAttribute('target', '_blank');
    expect(websiteLink).toHaveAttribute('rel', 'noopener noreferrer');

    const phoneLink = screen.getByRole('link', { name: /Call Venue/i });
    expect(phoneLink).toHaveAttribute('href', 'tel:+842363572935');

    // Report Issue / Bug and Sprint 3 review placeholder are removed; live CatalogReviews renders.
    expect(screen.queryByRole('button', { name: 'Report Issue / Bug' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View Reviews' })).not.toBeInTheDocument();
    expect(screen.queryByText(/being worked on for Sprint 3/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Example rating/i)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'AI review summary' })).toBeInTheDocument();
    expect(
      await screen.findByText('Incredible Cham sculptures and clean galleries.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Add to Day 1 Itinerary passes real catalog name and coordinates.
    fireEvent.click(screen.getByRole('button', { name: '+ Add to Day 1 Itinerary' }));
    expect(await screen.findByLabelText('Activity name')).toHaveValue(
      'Bảo tàng Điêu khắc Chăm Đà Nẵng',
    );
  });

  it('shows clear empty states when a place has no verified contacts and handles contact fetch failures without placeholder modals', async () => {
    const fetchMock = stubCatalogFetch({ contactsStatus: 500 });
    history.replaceState(null, '', `/#place/${catalogRecords[1].id}`);
    render(<Trips user={user} onExpired={vi.fn()} />);

    expect(
      await screen.findByRole('heading', { name: 'Bảo tàng Mỹ thuật Đà Nẵng' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Verified contact details could not be loaded.',
    );

    // Retry with 200 empty contacts response.
    stubCatalogFetch();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No verified website available.')).toBeInTheDocument();
    expect(screen.getByText('No verified phone number available.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Visit Website ↗' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Call Venue/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).includes(`/v1/discovery/${catalogRecords[1].id}/contacts`),
      ),
    ).toBe(true);
  });
});
