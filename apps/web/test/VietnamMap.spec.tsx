import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const sdk = vi.hoisted(() => ({
  options: vi.fn(),
  setPadding: vi.fn(),
  flyTo: vi.fn(),
  addSource: vi.fn(),
  addLayer: vi.fn(),
  remove: vi.fn(),
  coordinates: vi.fn(),
  content: vi.fn(),
  markerRemove: vi.fn(),
  center: { lat: 21.0285, lng: 105.8542 },
  events: {} as Record<string, () => void>,
}));
vi.mock('maplibre-gl', () => ({
  setWorkerUrl: vi.fn(),
  Map: class {
    padding = { left: 0, right: 0, top: 0, bottom: 0 };
    setPadding(value: { left: number; right: number; top: number; bottom: number }) {
      this.padding = value;
      sdk.setPadding(value);
    }
    getPadding() {
      return this.padding;
    }
    constructor(options: unknown) {
      sdk.options(options);
    }
    on(event: string, cb: () => void) {
      sdk.events[event] = cb;
    }
    addSource = sdk.addSource;
    addLayer = sdk.addLayer;
    flyTo = sdk.flyTo;
    remove = sdk.remove;
    getCenter() {
      return sdk.center;
    }
    resize() {}
    zoomIn() {}
    zoomOut() {}
  },
  Marker: class {
    setLngLat(value: unknown) {
      sdk.coordinates(value);
      return this;
    }
    setPopup() {
      return this;
    }
    addTo() {
      return this;
    }
    togglePopup() {}
    remove = sdk.markerRemove;
  },
  Popup: class {
    setDOMContent(value: HTMLElement) {
      sdk.content(value);
      return this;
    }
  },
}));
import { VietnamMap } from '../src/map/VietnamMap';
const suggestion = { id: 'goong/1+', name: '<b>Cafe</b>', address: 'Hanoi', category: 'cafe' };
const place = {
  ...suggestion,
  address: 'Hang Bac, Hanoi',
  lat: 21.03,
  lng: 105.85,
  source: 'Goong',
};
function respond(value: unknown) {
  return new Response(JSON.stringify(value));
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('VITE_GOONG_MAPTILES_KEY', 'tile-key');
  sdk.center = { lat: 21.0285, lng: 105.8542 };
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
});
describe('Goong Vietnam map', () => {
  it('explains an expired session and sends same-origin credentials for live search', async () => {
    const upstream = vi.fn(async () => new Response('{}', { status: 401 }));
    vi.stubGlobal('fetch', upstream);
    render(<VietnamMap initialQuery="Cafe" />);
    act(() => sdk.events.load());
    await screen.findByText('Sign in to search places. Your session may have expired.');
    expect(upstream).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ credentials: 'same-origin' }),
    );
  });
  it('keeps category filters disabled without making category requests', () => {
    const upstream = vi.fn();
    vi.stubGlobal('fetch', upstream);
    render(<VietnamMap />);
    act(() => sdk.events.load());
    for (const name of ['All places', 'Restaurants', 'Cafes', 'Hotels', 'Attractions']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
    fireEvent.click(screen.getByRole('button', { name: 'Cafes' }));
    expect(upstream).not.toHaveBeenCalled();
  });
  it('refreshes results for another trip even when its query is identical', async () => {
    const upstream = vi.fn(async (url: unknown) =>
      respond(String(url).includes('/places/') ? place : { items: [suggestion], source: 'Goong' }),
    );
    vi.stubGlobal('fetch', upstream);
    const view = render(<VietnamMap initialQuery="Cafe" queryContext="trip-one" resultCards />);
    act(() => sdk.events.load());
    await waitFor(() => expect(upstream).toHaveBeenCalledTimes(2));
    view.rerender(<VietnamMap initialQuery="Cafe" queryContext="trip-two" resultCards />);
    await waitFor(() => expect(upstream).toHaveBeenCalledTimes(4));
    expect(sdk.options).toHaveBeenCalledTimes(1);
  });
  it('initializes a destination that arrives after a direct itinerary load', async () => {
    const view = render(<VietnamMap queryContext="trip-one" initialQuery="" showSearch={false} />);
    act(() => sdk.events.load());
    view.rerender(<VietnamMap queryContext="trip-one" initialQuery="Hanoi" showSearch={false} />);
    view.rerender(<VietnamMap queryContext="trip-one" initialQuery="Hanoi" resultCards />);
    expect(screen.getByRole('searchbox', { name: 'Search Vietnam places' })).toHaveValue('Hanoi');
  });
  it('loads Goong tiles in Hanoi, adds labels and cleans up the renderer', () => {
    const view = render(<VietnamMap />);
    expect(sdk.options).toHaveBeenLastCalledWith(
      expect.objectContaining({
        style: 'https://tiles.goong.io/assets/goong_map_web.json?api_key=tile-key',
        center: [105.8542, 21.0285],
        zoom: 13,
      }),
    );
    act(() => sdk.events.load());
    expect(screen.getByLabelText('Interactive Vietnam map')).toHaveAttribute('aria-busy', 'false');
    expect(sdk.addSource).toHaveBeenCalledWith(
      'vietnam-island-labels',
      expect.objectContaining({ type: 'geojson' }),
    );
    view.unmount();
    expect(sdk.remove).toHaveBeenCalled();
  });
  it('shows a configuration state without requesting tiles when the key is missing', () => {
    vi.stubEnv('VITE_GOONG_MAPTILES_KEY', '');
    render(<VietnamMap />);
    expect(
      screen.getByText('The map is temporarily unavailable. Please try again later.'),
    ).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/VITE_GOONG_MAPTILES_KEY|GOONG_API_KEY|\.env/);
    expect(sdk.options).not.toHaveBeenCalled();
  });
  it('debounces suggestions, resolves detail and emits selection with a safe popup', async () => {
    const upstream = vi.fn(async (url: unknown) =>
      respond(String(url).includes('/places/') ? place : { items: [suggestion], source: 'Goong' }),
    );
    vi.stubGlobal('fetch', upstream);
    const selected = vi.fn();
    render(<VietnamMap onSelectPlace={selected} />);
    act(() => sdk.events.load());
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'caf' } });
    expect(upstream).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'cafe' } });
    await screen.findByRole('option');
    expect(upstream).toHaveBeenCalledTimes(1);
    expect(String(upstream.mock.calls[0][0])).toContain('/api/v1/maps/places?');
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' });
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
    await waitFor(() => expect(selected).toHaveBeenCalledWith(place));
    expect(String(upstream.mock.calls[1][0])).toContain('goong%2F1%2B');
    expect(sdk.coordinates).toHaveBeenCalledWith([105.85, 21.03]);
    const content = sdk.content.mock.calls.at(-1)![0] as HTMLElement;
    expect(content.querySelector('b')).toBeNull();
    expect(content.querySelector('a')?.href).toBe('https://maps.goong.io/?pid=goong%2F1%2B');
  });
  it('searches a category around the map center, plots POIs, and refreshes a moved area', async () => {
    const upstream = vi.fn(async (url: unknown) =>
      respond(String(url).includes('/places/') ? place : { items: [suggestion], source: 'Goong' }),
    );
    vi.stubGlobal('fetch', upstream);
    const selected = vi.fn();
    const view = render(<VietnamMap onSelectPlace={selected} categoryFiltersEnabled />);
    act(() => sdk.events.load());
    fireEvent.click(screen.getByRole('button', { name: 'Cafes' }));
    await waitFor(() => expect(sdk.coordinates).toHaveBeenCalledWith([105.85, 21.03]));
    expect(String(upstream.mock.calls[0][0])).toContain('category=cafes');
    expect(String(upstream.mock.calls[0][0])).toContain('lat=21.0285');
    expect(selected).not.toHaveBeenCalled();
    expect(screen.getByText(/Keyword matches/)).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' });
    expect(screen.getByRole('combobox')).not.toHaveAttribute('aria-activedescendant');
    fireEvent.click(screen.getByRole('button', { name: 'Show <b>Cafe</b> on map' }));
    expect(selected).toHaveBeenCalledWith(place);
    sdk.center = { lat: 16.05, lng: 108.2 };
    act(() => sdk.events.moveend());
    fireEvent.click(screen.getByRole('button', { name: 'Search this area' }));
    await waitFor(() =>
      expect(upstream.mock.calls.some((call) => String(call[0]).includes('lat=16.05'))).toBe(true),
    );
    view.unmount();
    expect(sdk.markerRemove).toHaveBeenCalled();
  });
  it('ignores a stale suggestion response after the query changes', async () => {
    let resolveOld!: (response: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn((url: unknown) =>
        String(url).includes('q=old')
          ? new Promise<Response>((resolve) => {
              resolveOld = resolve;
            })
          : Promise.resolve(
              respond({ items: [{ ...suggestion, name: 'New place' }], source: 'Goong' }),
            ),
      ),
    );
    render(<VietnamMap />);
    act(() => sdk.events.load());
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'old' } });
    await waitFor(() => expect(resolveOld).toBeTypeOf('function'));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'new' } });
    await screen.findByRole('option', { name: /New place/ });
    await act(async () => resolveOld(respond({ items: [suggestion], source: 'Goong' })));
    expect(screen.queryByRole('option', { name: /<b>Cafe/ })).not.toBeInTheDocument();
  });
  it('does not select an obsolete detail response after another query', async () => {
    let resolveDetail!: (response: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn((url: unknown) =>
        String(url).includes('/places/')
          ? new Promise<Response>((resolve) => {
              resolveDetail = resolve;
            })
          : Promise.resolve(respond({ items: [suggestion], source: 'Goong' })),
      ),
    );
    const selected = vi.fn();
    render(<VietnamMap onSelectPlace={selected} />);
    act(() => sdk.events.load());
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'cafe' } });
    fireEvent.click(await screen.findByRole('option'));
    await waitFor(() => expect(resolveDetail).toBeTypeOf('function'));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'hotel' } });
    await act(async () => resolveDetail(respond(place)));
    expect(selected).not.toHaveBeenCalled();
  });
  it('exposes empty results and safe errors without plotting malformed details', async () => {
    const upstream = vi.fn(async (url: unknown) =>
      respond(
        String(url).includes('/places/')
          ? { ...place, lat: 999 }
          : { items: [suggestion], source: 'Goong' },
      ),
    );
    vi.stubGlobal('fetch', upstream);
    const selected = vi.fn();
    render(<VietnamMap onSelectPlace={selected} />);
    act(() => sdk.events.load());
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'cafe' } });
    fireEvent.click(await screen.findByRole('option'));
    await screen.findByText(/Place details are unavailable/);
    expect(selected).not.toHaveBeenCalled();
    expect(sdk.coordinates).not.toHaveBeenCalled();
    upstream.mockImplementation(async () => respond({ items: [], source: 'Goong' }));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'nowhere' } });
    await screen.findByText(/No matching places/);
  });
  it('updates padding on the existing map instance without recreating it when leftPadding changes', () => {
    const { rerender } = render(<VietnamMap showSearch={false} hideSidebar leftPadding={448} />);
    expect(sdk.options).toHaveBeenCalledTimes(1);
    expect(sdk.remove).not.toHaveBeenCalled();

    const paddingCallsBefore = sdk.setPadding.mock.calls.length;
    rerender(<VietnamMap showSearch={false} hideSidebar leftPadding={840} />);

    expect(sdk.options).toHaveBeenCalledTimes(1);
    expect(sdk.remove).not.toHaveBeenCalled();
    expect(sdk.setPadding.mock.calls.length).toBeGreaterThan(paddingCallsBefore);
  });
});
