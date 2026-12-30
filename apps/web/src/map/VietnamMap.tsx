import { CuratedDetails } from './CuratedDetails';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RoutePin } from '../itinerary/useItineraryRoutes';
import type { ReactNode } from 'react';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { categories } from './goong';
import type { PlaceSuggestion, SelectedPlace } from './goong';
import { useGoongSearch } from './useGoongSearch';
import { matchDemoPlaces } from '../explore/demoPlaces';
import type { DemoPlace } from '../explore/demoPlaces';
import './map.css';
import placeGlyph from '../assets/traveler/ebd22.svg';
import collapseArrow from '../assets/itinerary/IconCollapseArrow.svg';
export type { SelectedPlace } from './goong';
const hanoi = { lat: 21.0285, lng: 105.8542 };

function popup(place: SelectedPlace) {
  const content = document.createElement('div'),
    title = document.createElement('strong');
  const address = document.createElement('p'),
    link = document.createElement('a');
  title.textContent = place.name;
  address.textContent = place.address;
  link.textContent = 'Open in Goong Maps ↗';
  link.href = `https://maps.goong.io/?pid=${encodeURIComponent(place.id)}`;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  content.append(title, address);
  if (!place.id.startsWith('vivu:') && !place.id.startsWith('curated:')) content.append(link);
  return new maplibregl.Popup({ offset: 24 }).setDOMContent(content);
}

export type DiscoveryMapPin = {
  id: string;
  name: string;
  lat: number;
  lng: number;
};

export function VietnamMap({
  onSelectPlace,
  onAddPlace,
  initialQuery = '',
  header,
  addLabel = 'Add to Trip',
  leftPadding = 390,
  showSearch = true,
  resultCards = false,
  mapActive = true,
  queryContext,
  categoryFiltersEnabled = false,
  hideSidebar = false,
  onPlaceDetails,
  onDemoDetails,
  onAddDemoPlace,
  routePins,
  routeLines,
  routeLabel,
  discoveryPins,
  selectedPinId = null,
  onSelectPin,
}: {
  onSelectPlace?: (place: SelectedPlace) => void;
  onAddPlace?: (place: SelectedPlace) => void;
  initialQuery?: string;
  header?: ReactNode;
  addLabel?: string;
  leftPadding?: number;
  showSearch?: boolean;
  resultCards?: boolean;
  mapActive?: boolean;
  queryContext?: string;
  categoryFiltersEnabled?: boolean;
  hideSidebar?: boolean;
  onPlaceDetails?: (place: SelectedPlace) => void;
  onDemoDetails?: (place: DemoPlace) => void;
  onAddDemoPlace?: (place: DemoPlace) => void;
  routePins?: RoutePin[];
  routeLines?: [number, number][][];
  routeLabel?: string;
  discoveryPins?: DiscoveryMapPin[];
  selectedPinId?: string | null;
  onSelectPin?: (id: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null),
    map = useRef<maplibregl.Map | null>(null);
  const marker = useRef<maplibregl.Marker | null>(null);
  const [ready, setReady] = useState(false),
    [mapError, setMapError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [active, setActive] = useState(-1),
    [moved, setMoved] = useState(false);
  const getCenter = useCallback(() => {
    const center = map.current?.getCenter();
    return center
      ? { lat: center.lat, lng: ((((center.lng + 180) % 360) + 360) % 360) - 180 }
      : hanoi;
  }, []);
  const search = useGoongSearch(
    ready && showSearch && mapActive,
    initialQuery,
    getCenter,
    resultCards,
    queryContext,
  );
  const { selectResolved: setSelectedPlace, category, changeCategory } = search;
  useEffect(() => {
    if (!categoryFiltersEnabled && category !== 'all') changeCategory('all');
  }, [categoryFiltersEnabled, category, changeCategory]);
  const selectResolved = useCallback(
    (place: SelectedPlace) => {
      setSelectedPlace(place);
      const instance = map.current;
      if (instance) {
        instance.flyTo({
          center: [place.lng, place.lat],
          zoom: 16,
          padding: instance.getPadding(),
        });
        marker.current?.remove();
        const element = document.createElement('div');
        element.className = 'vietnam-place-marker';
        element.setAttribute('aria-label', place.name);
        marker.current = new maplibregl.Marker({ element })
          .setLngLat([place.lng, place.lat])
          .setPopup(popup(place))
          .addTo(instance);
        marker.current.togglePopup();
      }
      onSelectPlace?.(place);
    },
    [setSelectedPlace, onSelectPlace],
  );

  const leftPaddingRef = useRef(leftPadding);

  const applyMapPadding = useCallback((instance: maplibregl.Map, paddingLeft: number) => {
    instance.setPadding({
      left:
        window.innerWidth > 760
          ? Math.min(paddingLeft, Math.max(0, (container.current?.clientWidth ?? 0) - 80))
          : 0,
      right: 0,
      top: 0,
      bottom: 0,
    });
  }, []);

  useEffect(() => {
    const key = import.meta.env.VITE_GOONG_MAPTILES_KEY?.trim();
    if (!key) {
      setMapError('The map is temporarily unavailable. Please try again later.');
      return;
    }
    if (!container.current) return;
    let instance: maplibregl.Map;
    maplibregl.setWorkerUrl(workerUrl);
    try {
      instance = new maplibregl.Map({
        container: container.current,
        style: `https://tiles.goong.io/assets/goong_map_web.json?api_key=${encodeURIComponent(key)}`,
        center: [hanoi.lng, hanoi.lat],
        zoom: 13,
      });
    } catch {
      setMapError('The map needs WebGL. Enable hardware acceleration or try another browser.');
      return;
    }
    map.current = instance;
    applyMapPadding(instance, leftPaddingRef.current);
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
    instance.on('moveend', () => setMoved(true));
    instance.on('error', () => setMapError('The map could not load. Please try again later.'));
    const resize = new ResizeObserver(() => {
      instance.resize();
      applyMapPadding(instance, leftPaddingRef.current);
    });
    resize.observe(container.current);
    return () => {
      resize.disconnect();
      marker.current?.remove();
      marker.current = null;
      instance.remove();
      map.current = null;
    };
  }, [applyMapPadding]);

  useEffect(() => {
    leftPaddingRef.current = leftPadding;
    if (map.current) applyMapPadding(map.current, leftPadding);
  }, [leftPadding, applyMapPadding]);

  useEffect(() => {
    const instance = map.current;
    if (!ready || !instance || !mapActive || !routePins?.length) return;
    const groups = new Map<string, RoutePin[]>();
    for (const pin of routePins) {
      const key = `${pin.lat},${pin.lng}`;
      const group = groups.get(key) ?? [];
      group.push(pin);
      groups.set(key, group);
    }
    const markers = [...groups.values()].map((group) => {
      const element = document.createElement('div');
      element.className = 'itinerary-route-marker';
      element.textContent = group.map((pin) => pin.number).join('·');
      element.title = group.map((pin) => `${pin.number}. ${pin.title}`).join(', ');
      element.setAttribute('role', 'img');
      element.setAttribute('aria-label', element.title);
      return new maplibregl.Marker({ element })
        .setLngLat([group[0].lng, group[0].lat])
        .addTo(instance);
    });
    return () => {
      markers.forEach((item) => item.remove());
    };
  }, [ready, mapActive, routePins]);

  useEffect(() => {
    const instance = map.current;
    if (!ready || !instance || !mapActive || !routePins?.length) return;
    const bounds = new maplibregl.LngLatBounds();
    for (const pin of routePins) bounds.extend([pin.lng, pin.lat]);
    for (const line of routeLines ?? []) for (const position of line) bounds.extend(position);
    instance.fitBounds(bounds, {
      padding: { top: 84, right: 80, left: 36, bottom: 48 },
      maxZoom: 15,
      duration: 0,
    });
    if (!routeLines?.length) return;
    const source = 'itinerary-roads';
    instance.addSource(source, {
      type: 'geojson',
      data: {
        type: 'Feature',
        properties: {},
        geometry: { type: 'MultiLineString', coordinates: routeLines },
      },
    });
    for (const [id, color, width] of [
      ['itinerary-casing', '#ffffff', 9],
      ['itinerary-line', '#2459e6', 6],
    ] as const) {
      instance.addLayer({
        id,
        source,
        type: 'line',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': color, 'line-width': width },
      });
    }
    return () => {
      if (map.current !== instance) return;
      if (instance.getLayer('itinerary-line')) instance.removeLayer('itinerary-line');
      if (instance.getLayer('itinerary-casing')) instance.removeLayer('itinerary-casing');
      if (instance.getSource(source)) instance.removeSource(source);
    };
  }, [ready, mapActive, routePins, routeLines]);

  useEffect(() => {
    if (!ready || !map.current || !discoveryPins) return;
    const instance = map.current;
    const markers = discoveryPins.map((pin) => {
      const element = document.createElement('button');
      element.className = pin.id === selectedPinId ? 'vietnam-place-marker' : 'vietnam-poi-marker';
      element.type = 'button';
      element.textContent = pin.id === selectedPinId ? '★' : '●';
      element.setAttribute('aria-label', `Ghim bản đồ ${pin.name}`);
      element.addEventListener('click', () => {
        instance.flyTo({ center: [pin.lng, pin.lat], zoom: 14, padding: instance.getPadding() });
        onSelectPin?.(pin.id);
      });
      return new maplibregl.Marker({ element }).setLngLat([pin.lng, pin.lat]).addTo(instance);
    });
    return () => {
      markers.forEach((item) => item.remove());
    };
  }, [ready, discoveryPins, selectedPinId, onSelectPin]);
  useEffect(() => {
    if (!ready || !map.current || discoveryPins || !showSearch) return;
    const instance = map.current;
    const markers = search.pois
      .filter((place) => place.id !== search.selected?.id)
      .map((place) => {
        const element = document.createElement('button');
        element.className = 'vietnam-poi-marker';
        element.type = 'button';
        element.textContent = '●';
        element.setAttribute('aria-label', `Show ${place.name} on map`);
        element.addEventListener('click', () => selectResolved(place));
        return new maplibregl.Marker({ element }).setLngLat([place.lng, place.lat]).addTo(instance);
      });
    return () => {
      markers.forEach((item) => item.remove());
    };
  }, [ready, discoveryPins, search.pois, search.selected?.id, selectResolved, showSearch]);
  useEffect(() => {
    if (!search.selected || !showSearch) {
      marker.current?.remove();
      marker.current = null;
    }
  }, [search.selected, showSearch]);
  const choose = async (item: PlaceSuggestion) => {
    setActive(-1);
    const place = await search.resolve(item);
    if (place) selectResolved(place);
  };
  const demoKind = categories.find(([value]) => value === search.category)?.[2];
  const matches =
    resultCards && onDemoDetails
      ? matchDemoPlaces(search.query).filter((place) => !demoKind || place.kind === demoKind)
      : [];
  return (
    <div className="vietnam-map">
      <div
        ref={container}
        className="vietnam-map-canvas"
        aria-label="Interactive Vietnam map"
        aria-busy={!ready && !mapError}
      />
      {routeLabel && <span className="itinerary-route-label">{routeLabel}</span>}
      {!hideSidebar && (
        <>
          <section
            className={`vietnam-map-search ${resultCards ? 'vietnam-map-search--cards' : ''} ${sidebarOpen ? '' : 'vietnam-map-search--collapsed'}`}
            aria-label="Find places with Goong"
          >
            {header ?? <h1>Explore Vietnam</h1>}
            {showSearch && (
              <>
                <label htmlFor="vietnam-place-search">Find a place</label>
                <input
                  id="vietnam-place-search"
                  role={resultCards ? 'searchbox' : 'combobox'}
                  aria-label="Search Vietnam places"
                  aria-autocomplete={resultCards ? undefined : 'list'}
                  aria-expanded={
                    resultCards
                      ? undefined
                      : search.category === 'all' && search.suggestions.length > 0
                  }
                  aria-controls={resultCards ? undefined : 'vietnam-place-results'}
                  aria-activedescendant={active >= 0 ? `vietnam-place-${active}` : undefined}
                  value={search.query}
                  maxLength={120}
                  placeholder="Search restaurants, cafes, landmarks…"
                  onChange={(event) => {
                    setActive(-1);
                    search.changeQuery(event.target.value);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown') {
                      event.preventDefault();
                      setActive((value) => Math.min(value + 1, search.suggestions.length - 1));
                    } else if (event.key === 'ArrowUp') {
                      event.preventDefault();
                      setActive((value) =>
                        search.suggestions.length ? Math.max(0, value - 1) : -1,
                      );
                    } else if (event.key === 'Enter') {
                      event.preventDefault();
                      if (search.suggestions[active]) void choose(search.suggestions[active]);
                    } else if (event.key === 'Escape') {
                      setActive(-1);
                      search.dismiss();
                    }
                  }}
                />
                <div
                  className="vietnam-map-categories"
                  role="group"
                  aria-label="Place categories"
                  aria-describedby={categoryFiltersEnabled ? undefined : 'category-filter-notice'}
                >
                  {categories.map(([value, label]) => (
                    <button
                      key={value}
                      aria-pressed={search.category === value}
                      disabled={!categoryFiltersEnabled}
                      onClick={() => {
                        setActive(-1);
                        search.changeCategory(search.category === value ? 'all' : value);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {!categoryFiltersEnabled && (
                  <small id="category-filter-notice" className="category-filter-notice">
                    Category filters are not available yet.
                  </small>
                )}
                <button
                  className="vietnam-search-area"
                  aria-label="Search this area"
                  disabled={
                    !ready ||
                    search.busy ||
                    (search.category === 'all' && search.query.trim().length < 2)
                  }
                  onClick={() => {
                    setActive(-1);
                    setMoved(false);
                    search.refresh();
                  }}
                >
                  Search this area{moved ? ' ↻' : ''}
                </button>
                {search.category !== 'all' && (
                  <p className="vietnam-category-hint">
                    Keyword matches near this area · categories may vary.
                  </p>
                )}
                {search.category === 'all' && search.suggestions.length > 0 && (
                  <ul id="vietnam-place-results" role="listbox">
                    {search.suggestions.map((place, index) => (
                      <li
                        key={place.id}
                        role="option"
                        id={`vietnam-place-${index}`}
                        aria-selected={active === index}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => void choose(place)}
                      >
                        <strong>{place.name}</strong>
                        <small>
                          {place.category} · {place.address}
                        </small>
                      </li>
                    ))}
                  </ul>
                )}
                {search.status && <p role="status">{search.status}</p>}
                {(matches.length > 0 || search.pois.length > 0) && (
                  <ul className="vietnam-poi-results" aria-label="Nearby places">
                    {matches.map((place) => (
                      <li key={place.id} className="goong-demo-place">
                        <span className="goong-place-photo">
                          <img src={place.photoUrls[0]} alt="" />
                        </span>
                        <div className="goong-demo-place-copy">
                          <strong>{place.name}</strong>
                          <small>{place.address}</small>
                          <small className="goong-category">Demo place</small>
                        </div>
                        <div className="goong-place-actions">
                          <button
                            type="button"
                            className="goong-details-place"
                            aria-label={`Details for ${place.name}`}
                            onClick={() => onDemoDetails?.(place)}
                          >
                            Details
                          </button>
                          {onAddDemoPlace && (
                            <button
                              type="button"
                              className="goong-add-place"
                              onClick={() => onAddDemoPlace(place)}
                            >
                              {addLabel}
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                    {search.pois.map((place) => (
                      <li
                        key={place.id}
                        className={search.selected?.id === place.id ? 'is-selected' : ''}
                      >
                        {resultCards && (
                          <span className="goong-place-photo">
                            <img
                              src={place.photo?.url ?? placeGlyph}
                              alt=""
                              referrerPolicy="no-referrer"
                            />
                            <small>{place.photo?.credit ?? 'Photo unavailable'}</small>
                          </span>
                        )}
                        <button
                          aria-label={`Show ${place.name} on map`}
                          onClick={() => selectResolved(place)}
                        >
                          <strong>{place.name}</strong>
                          <small>{place.address}</small>
                          <small className="goong-category">
                            {place.category} · {place.source}
                          </small>
                        </button>
                        {resultCards && (onPlaceDetails || onAddPlace) && (
                          <div className="goong-place-actions">
                            {onPlaceDetails && (
                              <button
                                type="button"
                                className="goong-details-place"
                                aria-label={`Details for ${place.name}`}
                                onClick={() => onPlaceDetails(place)}
                              >
                                Details
                              </button>
                            )}
                            {onAddPlace && (
                              <button
                                type="button"
                                className="goong-add-place"
                                onClick={() => onAddPlace(place)}
                              >
                                {addLabel}
                              </button>
                            )}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {search.selected && !resultCards && (
                  <article className="vietnam-selected-place" aria-label="Selected place">
                    <h2>{search.selected.name}</h2>
                    <p>{search.selected.address}</p>
                    <small>
                      {search.selected.category} · Source: {search.selected.source}
                    </small>
                    <CuratedDetails place={search.selected} />
                    {onAddPlace && (
                      <button
                        className="planner-primary"
                        onClick={() => onAddPlace(search.selected!)}
                      >
                        {addLabel}
                      </button>
                    )}
                  </article>
                )}
                {!search.status &&
                  !search.selected &&
                  !search.suggestions.length &&
                  !search.pois.length &&
                  !matches.length && (
                    <p>Search for a place or choose a category to explore this area.</p>
                  )}
                <small className="vietnam-map-source">
                  Curated places by ViVu · Check details for price sources.
                </small>
              </>
            )}
          </section>
          {!onPlaceDetails && (
            <button
              className={`map-sidebar-toggle ${sidebarOpen ? '' : 'is-collapsed'}`}
              aria-label={sidebarOpen ? 'Collapse places panel' : 'Expand places panel'}
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              <img src={collapseArrow} alt="" />
            </button>
          )}
        </>
      )}
      {discoveryPins && discoveryPins.length > 0 && !ready && (
        <div className="explore-map-pin-strip" role="group" aria-label="Ghim địa điểm trên bản đồ">
          {discoveryPins.map((pin) => (
            <button
              key={pin.id}
              type="button"
              className={`explore-map-pin-chip ${pin.id === selectedPinId ? 'is-selected' : ''}`}
              aria-label={`Ghim bản đồ ${pin.name}`}
              aria-pressed={pin.id === selectedPinId}
              onClick={() => onSelectPin?.(pin.id)}
            >
              📍 {pin.name}
            </button>
          ))}
        </div>
      )}
      <div className="vietnam-map-controls">
        <button aria-label="Zoom in" onClick={() => map.current?.zoomIn()}>
          +
        </button>
        <button aria-label="Zoom out" onClick={() => map.current?.zoomOut()}>
          −
        </button>
        <button
          aria-label="Reset map view"
          onClick={() => map.current?.flyTo({ center: [hanoi.lng, hanoi.lat], zoom: 13 })}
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
