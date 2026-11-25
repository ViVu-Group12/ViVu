import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { photonPlaces } from './photon';
import type { SelectedPlace } from './photon';
import './map.css';
export type { SelectedPlace } from './photon';
export function VietnamMap({ onSelectPlace }: { onSelectPlace?: (place: SelectedPlace) => void }) {
  const [ready, setReady] = useState(false);
  const container = useRef<HTMLDivElement>(null),
    map = useRef<maplibregl.Map | null>(null),
    marker = useRef<maplibregl.Marker | null>(null);
  const [query, setQuery] = useState(''),
    [results, setResults] = useState<SelectedPlace[]>([]),
    [status, setStatus] = useState(''),
    [mapError, setMapError] = useState(''),
    [active, setActive] = useState(-1);
  const selectedQuery = useRef('');
  useEffect(() => {
    if (!container.current) return;
    let instance: maplibregl.Map;
    maplibregl.setWorkerUrl(workerUrl);
    try {
      instance = new maplibregl.Map({
        container: container.current,
        style: 'https://tiles.openfreemap.org/styles/liberty',
        center: [105.8542, 21.0285],
        zoom: 13,
      });
    } catch {
      setMapError('The map needs WebGL. Enable hardware acceleration or try another browser.');
      return;
    }
    map.current = instance;
    instance.on('load', () => {
      setReady(true);
      setMapError('');
      instance.addSource('vietnam-island-labels', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              properties: { name: 'Quần đảo Hoàng Sa (Việt Nam)' },
              geometry: { type: 'Point', coordinates: [112, 16.5] },
            },
            {
              type: 'Feature',
              properties: { name: 'Quần đảo Trường Sa (Việt Nam)' },
              geometry: { type: 'Point', coordinates: [114, 10] },
            },
          ],
        },
      });
      instance.addLayer({
        id: 'vietnam-island-labels',
        type: 'symbol',
        source: 'vietnam-island-labels',
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 14,
          'text-allow-overlap': true,
        },
        paint: { 'text-color': '#053b30', 'text-halo-color': '#fff', 'text-halo-width': 2 },
      });
    });
    instance.on('error', () => setMapError('Some map data could not load. Check your connection.'));
    const resize = new ResizeObserver(() => instance.resize());
    resize.observe(container.current);
    return () => {
      resize.disconnect();
      marker.current?.remove();
      marker.current = null;
      instance.remove();
      map.current = null;
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    if (query.trim().length < 2 || query === selectedQuery.current) {
      setResults([]);
      setStatus('');
      return;
    }
    setResults([]);
    setActive(-1);
    setStatus('Searching…');
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(query.trim())}&lat=16.0&lon=108.0&limit=5`,
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error();
        const places = photonPlaces(await response.json());
        if (controller.signal.aborted) return;
        setResults(places);
        setStatus(places.length ? '' : 'No matching places in Vietnam.');
      } catch {
        if (!controller.signal.aborted) {
          setResults([]);
          setStatus('Search is unavailable. Please try again.');
        }
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);
  const select = (place: SelectedPlace) => {
    selectedQuery.current = place.name;
    setQuery(place.name);
    setResults([]);
    setStatus('');
    setActive(-1);
    const instance = map.current;
    if (instance) {
      instance.flyTo({ center: [place.lng, place.lat], zoom: 16 });
      marker.current?.remove();
      const content = document.createElement('div'),
        title = document.createElement('strong'),
        address = document.createElement('p'),
        link = document.createElement('a');
      title.textContent = place.name;
      address.textContent = place.address;
      link.textContent = 'Open in Google Maps ↗';
      link.href = `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      content.append(title, address, link);
      const element = document.createElement('div');
      element.className = 'vietnam-place-marker';
      element.setAttribute('aria-label', place.name);
      marker.current = new maplibregl.Marker({ element })
        .setLngLat([place.lng, place.lat])
        .setPopup(new maplibregl.Popup({ offset: 24 }).setDOMContent(content))
        .addTo(instance);
      marker.current.togglePopup();
    }
    onSelectPlace?.(place);
  };
  return (
    <div className="vietnam-map">
      <div
        ref={container}
        className="vietnam-map-canvas"
        aria-label="Interactive Vietnam map"
        aria-busy={!ready}
      />
      <div className="vietnam-map-search">
        <input
          role="combobox"
          aria-label="Search Vietnam places"
          aria-autocomplete="list"
          aria-expanded={results.length > 0}
          aria-controls="vietnam-place-results"
          aria-activedescendant={active >= 0 ? `vietnam-place-${active}` : undefined}
          value={query}
          placeholder="Search restaurants, cafes, landmarks…"
          onChange={(e) => {
            selectedQuery.current = '';
            setQuery(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((i) => Math.min(i + 1, results.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((i) => Math.max(0, i - 1));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              if (results[active]) select(results[active]);
            } else if (e.key === 'Escape') {
              setResults([]);
              setStatus('');
            }
          }}
        />
        {results.length > 0 && (
          <ul id="vietnam-place-results" role="listbox">
            {results.map((place, i) => (
              <li
                key={`${place.lng},${place.lat},${place.name}`}
                role="option"
                id={`vietnam-place-${i}`}
                aria-selected={active === i}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => select(place)}
              >
                <strong>{place.name}</strong>
                <small>
                  {place.category} · {place.address}
                </small>
              </li>
            ))}
          </ul>
        )}
        {status && <p role="status">{status}</p>}
      </div>
      <div className="vietnam-map-controls">
        <button aria-label="Zoom in" onClick={() => map.current?.zoomIn()}>
          +
        </button>
        <button aria-label="Zoom out" onClick={() => map.current?.zoomOut()}>
          −
        </button>
        <button
          aria-label="Reset map view"
          onClick={() => map.current?.flyTo({ center: [105.8542, 21.0285], zoom: 13 })}
        >
          ⌖
        </button>
      </div>
      {mapError && (
        <p className="vietnam-map-error" role="status">
          {mapError}
        </p>
      )}
    </div>
  );
}
