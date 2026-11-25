import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
const sdk = vi.hoisted(() => ({
  options: vi.fn(),
  flyTo: vi.fn(),
  addSource: vi.fn(),
  addLayer: vi.fn(),
  remove: vi.fn(),
  coordinates: vi.fn(),
  content: vi.fn(),
  events: {} as Record<string, () => void>,
}));
vi.mock('maplibre-gl', () => ({
  setWorkerUrl: vi.fn(),
  Map: class {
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
    remove() {}
  },
  Popup: class {
    setDOMContent(value: HTMLElement) {
      sdk.content(value);
      return this;
    }
  },
}));
import { VietnamMap } from '../src/map/VietnamMap';
describe('Vietnam map', () => {
  it('initializes Hanoi with the requested style and adds the custom labels on load', () => {
    const view = render(<VietnamMap />);
    expect(sdk.options).toHaveBeenLastCalledWith(
      expect.objectContaining({
        style: 'https://tiles.openfreemap.org/styles/liberty',
        center: [105.8542, 21.0285],
        zoom: 13,
      }),
    );
    sdk.events.load();
    expect(sdk.addSource).toHaveBeenCalledWith(
      'vietnam-island-labels',
      expect.objectContaining({ type: 'geojson' }),
    );
    expect(sdk.addLayer).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'symbol', id: 'vietnam-island-labels' }),
    );
    view.unmount();
    expect(sdk.remove).toHaveBeenCalled();
  });
  it('debounces search, selects longitude/latitude correctly and emits a safe place', async () => {
    const fetch = vi.fn(
      async (_url: unknown) =>
        new Response(
          JSON.stringify({
            features: [
              {
                geometry: { type: 'Point', coordinates: [105.85, 21.03] },
                properties: {
                  countrycode: 'vn',
                  name: '<b>Cafe</b>',
                  street: 'Hang Bac',
                  city: 'Hanoi',
                  osm_value: 'cafe',
                },
              },
            ],
          }),
        ),
    );
    vi.stubGlobal('fetch', fetch);
    const selected = vi.fn();
    render(<VietnamMap onSelectPlace={selected} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'caf' } });
    expect(fetch).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'cafe' } });
    fireEvent.click(await screen.findByRole('option'));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(String(fetch.mock.calls[0]?.[0])).toContain('lat=16.0&lon=108.0&limit=5');
    expect(selected).toHaveBeenCalledWith({
      name: '<b>Cafe</b>',
      address: 'Hang Bac, Hanoi',
      lng: 105.85,
      lat: 21.03,
      category: 'cafe',
    });
    expect(sdk.coordinates).toHaveBeenCalledWith([105.85, 21.03]);
    expect(sdk.flyTo).toHaveBeenCalledWith({ center: [105.85, 21.03], zoom: 16 });
    const content = sdk.content.mock.calls.at(-1)![0] as HTMLElement;
    expect(content.querySelector('b')).toBeNull();
    expect(content.querySelector('a')?.href).toContain('query=21.03,105.85');
    await waitFor(() => expect(screen.queryByRole('option')).not.toBeInTheDocument());
  });
});
