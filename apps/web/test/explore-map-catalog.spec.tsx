import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';

const sdk = vi.hoisted(() => ({
  flyTo: vi.fn(),
  content: vi.fn(),
  markers: [] as { element: HTMLElement; removed: boolean }[],
  center: { lat: 21.0285, lng: 105.8542 },
  events: {} as Record<string, () => void>,
}));
vi.mock('maplibre-gl', () => ({
  setWorkerUrl: vi.fn(),
  Map: class {
    on(event: string, callback: () => void) {
      sdk.events[event] = callback;
    }
    flyTo = sdk.flyTo;
    addSource() {}
    addLayer() {}
    setPadding() {}
    getPadding() {
      return { left: 0, right: 0, top: 0, bottom: 0 };
    }
    getCenter() {
      return sdk.center;
    }
    resize() {}
    remove() {}
  },
  Marker: class {
    entry: { element: HTMLElement; removed: boolean };
    constructor({ element }: { element: HTMLElement }) {
      this.entry = { element, removed: false };
      sdk.markers.push(this.entry);
    }
    setLngLat() {
      return this;
    }
    setPopup() {
      return this;
    }
    addTo() {
      return this;
    }
    togglePopup() {}
    remove() {
      this.entry.removed = true;
    }
  },
  Popup: class {
    setDOMContent(value: HTMLElement) {
      sdk.content(value);
      return this;
    }
  },
}));
import { I18nProvider } from '../src/i18n/I18nContext';
import { useI18n } from '../src/i18n/useI18n';
import { emptySharedFilters } from '../src/explore/sharedDiscoveryState';
import { VietnamMap } from '../src/map/VietnamMap';

const uuid = (n: number) => `c33a0000-0000-4000-8000-${String(n).padStart(12, '0')}`;
function record(n: number, overrides: Record<string, unknown> = {}) {
  return {
    id: uuid(n),
    kind: 'RESTAURANT',
    name: `Catalog ${n}`,
    region: 'Hà Nội',
    address: `${n} Hàng Bạc`,
    lat: 21 + n / 1000,
    lng: 105.85,
    indicativePrice: null,
    rating: null,
    updatedAt: null,
    websiteUrl: null,
    phone: null,
    evidence: [],
    ...overrides,
  };
}
const suggestion = (id: string, catalog?: unknown) => ({
  id,
  name: `Goong ${id}`,
  address: 'Hanoi',
  category: 'cafe',
  ...(catalog ? { catalog } : {}),
});
const detail = (id: string) => ({ ...suggestion(id), lat: 21.03, lng: 105.85, source: 'Goong' });

type Answer = (url: URL) => Response | Promise<Response>;
const goongDetail: Answer = (url) =>
  Response.json(detail(decodeURIComponent(url.pathname.split('/').at(-1)!)));
function stubApi({ catalog, goong }: { catalog: Answer; goong?: Answer }) {
  const calls = { catalog: [] as URL[], goong: [] as URL[], detail: [] as URL[] };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: unknown) => {
      const url = new URL(String(input), 'http://localhost');
      if (url.pathname === '/api/v1/discovery/records') {
        calls.catalog.push(url);
        return catalog(url);
      }
      if (url.pathname === '/api/v1/maps/places') {
        calls.goong.push(url);
        return goong?.(url) ?? Response.json({ items: [], source: 'Goong' });
      }
      calls.detail.push(url);
      return goongDetail(url);
    }),
  );
  return calls;
}
const catalogItems =
  (items: unknown[], total = items.length): Answer =>
  () =>
    Response.json({ items, total, page: 1, pageSize: 10 });
const goongItems =
  (...items: unknown[]): Answer =>
  () =>
    Response.json({ items, source: 'Goong' });

function explore(props: Partial<ComponentProps<typeof VietnamMap>> = {}) {
  return (
    <VietnamMap
      resultCards
      categoryFiltersEnabled
      initialQuery="pho"
      onCatalogDetails={vi.fn()}
      {...props}
    />
  );
}
const loadMap = () => act(() => sdk.events.load());
const group = (name: string) => screen.findByRole('region', { name });
const marker = (label: string) =>
  sdk.markers.filter(
    ({ element, removed }) => !removed && element.getAttribute('aria-label') === label,
  );

beforeEach(() => {
  vi.clearAllMocks();
  sdk.markers.length = 0;
  sdk.events = {};
  sdk.center = { lat: 21.0285, lng: 105.8542 };
  vi.stubEnv('VITE_GOONG_MAPTILES_KEY', 'tile-key');
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Compact Explore catalog search (US009, issue #118)', () => {
  it('focuses the catalog pin without opening Detail or creating a draft', async () => {
    stubApi({ catalog: catalogItems([record(1)]) });
    const onCatalogDetails = vi.fn(),
      onAddCatalogPlace = vi.fn();
    render(
      <VietnamMap
        resultCards
        initialQuery="pho"
        onCatalogDetails={onCatalogDetails}
        onAddCatalogPlace={onAddCatalogPlace}
      />,
    );
    loadMap();
    const catalog = within(await group('ViVu catalog'));
    fireEvent.click(catalog.getByRole('button', { name: 'Show Catalog 1 on map' }));
    expect(sdk.flyTo).toHaveBeenCalledWith(expect.objectContaining({ center: [105.85, 21.001] }));
    expect(onCatalogDetails).not.toHaveBeenCalled();
    expect(onAddCatalogPlace).not.toHaveBeenCalled();
    fireEvent.click(catalog.getByRole('button', { name: 'Add to Trip' }));
    expect(onAddCatalogPlace).toHaveBeenCalledWith({ name: 'Catalog 1', lat: 21.001, lng: 105.85 });
    expect(onCatalogDetails).not.toHaveBeenCalled();
  });

  it('shows catalog cards without map tiles or Goong', async () => {
    vi.stubEnv('VITE_GOONG_MAPTILES_KEY', '');
    const calls = stubApi({ catalog: catalogItems([record(1)]) });
    const onCatalogDetails = vi.fn();
    render(explore({ onCatalogDetails }));
    fireEvent.click(await screen.findByRole('button', { name: 'Details for Catalog 1' }));
    expect(onCatalogDetails).toHaveBeenCalledWith(
      expect.objectContaining({ id: uuid(1) }),
      undefined,
    );
    expect(calls.catalog[0].searchParams.get('q')).toBe('pho');
    expect(calls.goong).toHaveLength(0);
  });

  it('merges confirmed Goong matches by UUID and requests detail only for Goong-only places', async () => {
    const calls = stubApi({
      catalog: (url) =>
        url.searchParams.get('page') === '1'
          ? Response.json({ items: [record(1)], total: 12 })
          : Response.json({ items: [record(2)], total: 12 }),
      goong: goongItems(
        suggestion('mapped-1', record(1)),
        suggestion('mapped-2', record(2)),
        // The same name as a catalog record is not a confirmed identity.
        { ...suggestion('only'), name: 'Catalog 1' },
      ),
    });
    const onCatalogDetails = vi.fn();
    render(explore({ onCatalogDetails }));
    loadMap();
    await group('Goong suggestions');
    const catalog = await group('ViVu catalog');
    const names = () =>
      within(catalog)
        .getAllByRole('listitem')
        .map((item) => item.querySelector('strong')!.textContent);
    expect(names()).toEqual(['Catalog 1', 'Catalog 2']);
    expect(calls.goong[0].searchParams.get('explore')).toBe('true');
    expect(calls.detail.map((url) => url.pathname)).toEqual(['/api/v1/maps/places/only']);
    expect(screen.getByText('Showing 1 of 12 catalog places')).toBeInTheDocument();

    fireEvent.click(within(catalog).getByRole('button', { name: 'Details for Catalog 2' }));
    expect(onCatalogDetails).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: uuid(2) }),
      'mapped-2',
    );
    act(() => marker('Map pin Catalog 1')[0].element.click());
    expect(onCatalogDetails).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: uuid(1) }),
      'mapped-1',
    );

    // The next page contains only a place that is already shown.
    fireEvent.click(within(catalog).getByRole('button', { name: 'Show more places' }));
    await screen.findByText('Showing 2 of 12 catalog places');
    expect(names()).toEqual(['Catalog 1', 'Catalog 2']);
    expect(marker('Map pin Catalog 2')).toHaveLength(1);
  });

  it('carries advanced constraints into compact search and withholds known mismatches', async () => {
    const calls = stubApi({
      catalog: catalogItems([]),
      goong: goongItems(
        suggestion('priced', record(1, { indicativePrice: '80000' })),
        suggestion('unconfirmed'),
      ),
    });
    const filters = {
      ...emptySharedFilters(),
      q: 'pho',
      region: 'Hà Nội',
      priceLimit: '50000',
      excludedAllergens: ['peanut'],
    };
    render(explore({ exploreFilters: filters }));
    loadMap();
    await group('Goong suggestions');
    await waitFor(() => expect(calls.catalog).toHaveLength(1));
    const params = calls.catalog[0].searchParams;
    expect(params.get('region')).toBe('Hà Nội');
    expect(params.get('priceLimit')).toBe('50000');
    expect(params.get('excludedAllergens')).toBe('peanut');
    expect(screen.queryByText('Catalog 1')).toBeNull();
    expect(screen.queryByText('Goong priced')).toBeNull();
    expect(screen.getByText(/Not checked against filters/)).toBeVisible();
    expect(calls.detail).toHaveLength(1);
  });

  it('applies the selected kind to both sources and reports only user edits', async () => {
    const calls = stubApi({
      catalog: (url) =>
        Response.json({
          items: url.searchParams.get('kind') === 'HOTEL' ? [record(3, { kind: 'HOTEL' })] : [],
          total: url.searchParams.get('kind') === 'HOTEL' ? 1 : 0,
        }),
      goong: goongItems(suggestion('mapped-1', record(1))),
    });
    const onExploreQuery = vi.fn();
    render(explore({ onExploreQuery }));
    loadMap();
    await screen.findByRole('button', { name: 'Details for Catalog 1' });
    expect(onExploreQuery).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Hotel' }));
    expect(onExploreQuery).toHaveBeenLastCalledWith('pho', 'HOTEL');
    await screen.findByRole('button', { name: 'Details for Catalog 3' });
    await screen.findByText('No additional Goong suggestions.');
    expect(calls.goong.at(-1)!.searchParams.get('category')).toBe('hotels');
    // A catalog place of another kind is suppressed, not shown as an unknown Goong place.
    expect(screen.queryByText('Catalog 1')).not.toBeInTheDocument();
    expect(screen.queryByText('Goong mapped-1')).not.toBeInTheDocument();
    expect(calls.detail).toHaveLength(0);

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'bun' } });
    expect(onExploreQuery).toHaveBeenLastCalledWith('bun', 'HOTEL');
    fireEvent.click(screen.getByRole('button', { name: 'Hotel' }));
    expect(onExploreQuery).toHaveBeenLastCalledWith('bun', undefined);
  });

  it('debounces typing and ignores a catalog response from an earlier query', async () => {
    let answerOld!: (response: Response) => void;
    const calls = stubApi({
      catalog: (url) =>
        url.searchParams.get('q') === 'old'
          ? new Promise<Response>((resolve) => {
              answerOld = resolve;
            })
          : Response.json({ items: [record(2)], total: 1 }),
    });
    render(explore({ initialQuery: 'old' }));
    await waitFor(() => expect(answerOld).toBeTypeOf('function'));
    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: 'ne' } });
    fireEvent.change(input, { target: { value: 'new' } });
    await screen.findByText('Catalog 2');
    await act(async () => answerOld(Response.json({ items: [record(1)], total: 1 })));
    expect(screen.queryByText('Catalog 1')).not.toBeInTheDocument();
    expect(calls.catalog.map((url) => url.searchParams.get('q'))).toEqual(['old', 'new']);
  });

  it('keeps Goong usable and retries the catalog when the catalog fails', async () => {
    let broken = true;
    stubApi({
      catalog: () =>
        broken
          ? Response.json({}, { status: 500 })
          : Response.json({ items: [record(1)], total: 1 }),
      goong: goongItems(suggestion('only')),
    });
    render(explore());
    loadMap();
    await group('Goong suggestions');
    expect(screen.getByText('Catalog search is unavailable. Please try again.')).toBeVisible();
    broken = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry catalog' }));
    await group('ViVu catalog');
    expect(screen.getByRole('region', { name: 'Goong suggestions' })).toBeInTheDocument();
  });

  it('keeps the catalog usable and retries Goong when Goong fails', async () => {
    let broken = true;
    const calls = stubApi({
      catalog: catalogItems([record(1)]),
      goong: (url) =>
        broken ? Response.json({}, { status: 503 }) : goongItems(suggestion('only'))(url),
    });
    render(explore());
    loadMap();
    const retry = await screen.findByRole('button', { name: 'Retry Goong' });
    expect(await screen.findByText('Catalog 1')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Goong suggestions' })).not.toBeInTheDocument();
    broken = false;
    fireEvent.click(retry);
    await group('Goong suggestions');
    expect(calls.goong).toHaveLength(2);
    expect(calls.catalog).toHaveLength(1);
  });

  it('keeps popup, Detail and Add to Trip for a Goong-only place', async () => {
    stubApi({ catalog: catalogItems([]), goong: goongItems(suggestion('only')) });
    const onPlaceDetails = vi.fn(),
      onAddPlace = vi.fn(),
      onCatalogDetails = vi.fn();
    render(explore({ onPlaceDetails, onAddPlace, onCatalogDetails }));
    loadMap();
    fireEvent.click(await screen.findByRole('button', { name: 'Show Goong only on map' }));
    const popup = sdk.content.mock.calls.at(-1)![0] as HTMLElement;
    expect(popup.querySelector('a')?.href).toBe('https://maps.goong.io/?pid=only');
    fireEvent.click(screen.getByRole('button', { name: 'Details for Goong only' }));
    expect(onPlaceDetails).toHaveBeenCalledWith(detail('only'));
    fireEvent.click(screen.getByRole('button', { name: 'Add to Trip' }));
    expect(onAddPlace).toHaveBeenCalledWith(detail('only'));
    expect(onCatalogDetails).not.toHaveBeenCalled();
  });

  it('keeps demo places in their own labeled group', async () => {
    stubApi({ catalog: catalogItems([]) });
    render(explore({ initialQuery: 'Hội An', onDemoDetails: vi.fn() }));
    expect(within(await group('Demo places')).getAllByText('Demo place').length).toBeGreaterThan(0);
    await screen.findByText('No matching places in the ViVu catalog.');
    expect(screen.queryByRole('region', { name: 'ViVu catalog' })).not.toBeInTheDocument();
  });

  it('changes language without repeating a request or clearing the query', async () => {
    const calls = stubApi({
      catalog: catalogItems([record(1)]),
      goong: goongItems(suggestion('only')),
    });
    function Toggle() {
      return <button onClick={useI18n().toggleLanguage}>Language</button>;
    }
    render(
      <I18nProvider initialLanguage="en">
        <Toggle />
        {explore()}
      </I18nProvider>,
    );
    loadMap();
    await group('Goong suggestions');
    fireEvent.click(screen.getByRole('button', { name: 'Language' }));
    expect(screen.getByRole('region', { name: 'Danh mục ViVu' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chi tiết Catalog 1' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Gợi ý từ Goong' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Tìm địa điểm ở Việt Nam' })).toHaveValue('pho');
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(calls.catalog).toHaveLength(1);
    expect(calls.goong).toHaveLength(1);
  });
});

describe('Map state shared with the Explore panel', () => {
  it('reports the center when the map is ready and after each move', () => {
    stubApi({ catalog: catalogItems([]) });
    const onCenterChange = vi.fn();
    render(explore({ onCenterChange }));
    expect(onCenterChange).not.toHaveBeenCalled();
    loadMap();
    expect(onCenterChange).toHaveBeenCalledTimes(1);
    sdk.center = { lat: 16.05, lng: 108.2 };
    act(() => sdk.events.moveend());
    expect(onCenterChange).toHaveBeenCalledTimes(2);
    expect(onCenterChange.mock.calls[1][0].lat).toBeCloseTo(16.05);
    expect(onCenterChange.mock.calls[1][0].lng).toBeCloseTo(108.2);
  });

  it('focuses a pin once when the selection changes, including a pin that arrives later', () => {
    stubApi({ catalog: catalogItems([]) });
    const pins = [1, 2].map((n) => ({ id: uuid(n), name: `Pin ${n}`, lat: 16 + n, lng: 108 }));
    const view = (selectedPinId: string | null, discoveryPins = pins) =>
      explore({ showSearch: false, hideSidebar: true, discoveryPins, selectedPinId });
    const { rerender } = render(view(null));
    loadMap();
    expect(sdk.flyTo).not.toHaveBeenCalled();
    rerender(view(uuid(1)));
    expect(sdk.flyTo).toHaveBeenLastCalledWith(expect.objectContaining({ center: [108, 17] }));
    rerender(view(uuid(1), [...pins]));
    expect(sdk.flyTo).toHaveBeenCalledTimes(1);
    rerender(view(uuid(3)));
    expect(sdk.flyTo).toHaveBeenCalledTimes(1);
    rerender(view(uuid(3), [...pins, { id: uuid(3), name: 'Pin 3', lat: 12, lng: 109 }]));
    expect(sdk.flyTo).toHaveBeenCalledTimes(2);
    expect(sdk.flyTo).toHaveBeenLastCalledWith(expect.objectContaining({ center: [109, 12] }));
  });

  it('does not request the catalog or Explore resolution for other uses of the map', async () => {
    const calls = stubApi({
      catalog: catalogItems([record(1)]),
      goong: goongItems(suggestion('only')),
    });
    render(<VietnamMap resultCards initialQuery="pho" />);
    loadMap();
    await screen.findByRole('button', { name: 'Show Goong only on map' });
    expect(calls.catalog).toHaveLength(0);
    expect(calls.goong[0].searchParams.has('explore')).toBe(false);
  });
});
