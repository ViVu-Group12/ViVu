import { isCatalogPhoto } from '../explore/catalogPlace';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RoutePin } from '../itinerary/useItineraryRoutes';
import type { CSSProperties, ReactNode } from 'react';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { categories } from './goong';
import type { PlaceSuggestion, SelectedPlace } from './goong';
import { useGoongSearch } from './useGoongSearch';
import { matchDemoPlaces } from '../explore/demoPlaces';
import type { DemoPlace } from '../explore/demoPlaces';
import {
  describeActiveFilters,
  type SharedDiscoveryFilters,
} from '../explore/sharedDiscoveryState';
import type { CatalogPlace } from '../explore/catalogPlace';
import { exploreKindTranslations } from '../explore/demoDetailTranslations';
import { useI18n } from '../i18n/useI18n';
import './map.css';
import placeGlyph from '../assets/traveler/ebd22.svg';
import collapseArrow from '../assets/itinerary/IconCollapseArrow.svg';
export type { SelectedPlace } from './goong';
const hanoi = { lat: 21.0285, lng: 105.8542 };

// Search and map messages are stored in English, so changing language never repeats a request.
const vietnameseMessages = new Map([
  ['Searching Goong…', 'Đang tìm trên Goong…'],
  ['No additional Goong suggestions.', 'Không có thêm gợi ý từ Goong.'],
  [
    'Some place details could not load. Search this area to retry.',
    'Không tải được chi tiết một số địa điểm. Hãy tìm lại khu vực này.',
  ],
  [
    'Sign in to search places. Your session may have expired.',
    'Hãy đăng nhập để tìm địa điểm. Phiên của bạn có thể đã hết hạn.',
  ],
  [
    'Place search is temporarily unavailable. Please try again later.',
    'Tìm kiếm địa điểm tạm thời không khả dụng. Vui lòng thử lại sau.',
  ],
  [
    'Place search limit reached. Please try again shortly.',
    'Đã đạt giới hạn tìm kiếm. Vui lòng thử lại sau ít phút.',
  ],
  [
    'Catalog search is unavailable. Please try again.',
    'Không thể tìm trong danh mục ViVu. Vui lòng thử lại.',
  ],
  [
    'The map is temporarily unavailable. Please try again later.',
    'Bản đồ tạm thời không khả dụng. Vui lòng thử lại sau.',
  ],
  [
    'The map needs WebGL. Enable hardware acceleration or try another browser.',
    'Bản đồ cần WebGL. Hãy bật tăng tốc phần cứng hoặc thử trình duyệt khác.',
  ],
  [
    'The map could not load. Please try again later.',
    'Không thể tải bản đồ. Vui lòng thử lại sau.',
  ],
]);

// The results wrapper scrolls, so the lists of each source inside it must not scroll separately.
const sourceListStyle: CSSProperties = {
  margin: 0,
  padding: 0,
  maxHeight: 'none',
  overflow: 'visible',
  boxShadow: 'none',
};
const sourceHeadingStyle: CSSProperties = { margin: '8px 0', fontSize: 13 };
const catalogPhotoStyle: CSSProperties = {
  width: '100%',
  height: '100%',
  objectFit: 'cover',
  borderRadius: 'inherit',
};

function hasPoint({ lat, lng }: { lat: number; lng: number }) {
  return (
    Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
  );
}

function CatalogPhoto({ urls, missingLabel }: { urls?: string[]; missingLabel: string }) {
  const [failed, setFailed] = useState<string[]>([]);
  const photo = urls?.find((url) => isCatalogPhoto(url) && !failed.includes(url));
  return (
    <span className="goong-place-photo">
      {photo ? (
        <img
          key={photo}
          src={photo}
          alt=""
          style={catalogPhotoStyle}
          referrerPolicy="no-referrer"
          onError={() => setFailed((current) => [...current, photo])}
        />
      ) : (
        <>
          <img src={placeGlyph} alt="" />
          <small>{missingLabel}</small>
        </>
      )}
    </span>
  );
}

function popup<T extends SelectedPlace | CatalogPlace>(
  place: T,
  linkLabel: string,
  detailLabel: string,
  onDetails?: (place: T) => void,
) {
  const content = document.createElement('div'),
    title = document.createElement('strong');
  const address = document.createElement('p'),
    link = document.createElement('a');
  title.textContent = place.name;
  address.textContent = place.address;
  link.textContent = linkLabel;
  link.href = `https://maps.goong.io/?pid=${encodeURIComponent(place.id)}`;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  content.append(title, address);
  if ('source' in place) content.append(link);
  if (onDetails) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'explore-details-btn';
    button.textContent = detailLabel;
    button.addEventListener('click', () => onDetails(place));
    content.append(button);
  }
  // A catalog popup is rebuilt with its marker, so opening it must not take focus from the card.
  return new maplibregl.Popup({ offset: 24, focusAfterOpen: 'source' in place }).setDOMContent(
    content,
  );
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
  keepSearch = false,
  onClearFilters,
  exploreFilters,
  onCatalogDetails,
  onAddCatalogPlace,
  onExploreQuery,
  onCenterChange,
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
  /** With resultCards, turns on the compact Explore search of the ViVu catalog. */
  keepSearch?: boolean;
  onClearFilters?: () => void;
  exploreFilters?: SharedDiscoveryFilters;
  onAddCatalogPlace?: (place: { name: string; lat: number; lng: number }) => void;
  onCatalogDetails?: (place: CatalogPlace, goongId?: string) => void;
  /** Called only when the user edits the query or category. */
  onExploreQuery?: (query: string, kind?: CatalogPlace['kind']) => void;
  /** Called when the map is ready and after every move, including moves made by the app. */
  onCenterChange?: (center: { lat: number; lng: number }) => void;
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
  const explore = resultCards && Boolean(onCatalogDetails);
  const { pick, language } = useI18n();
  const tx = useCallback(
    (en: string, vi: string) => (explore ? pick(en, vi) : en),
    [explore, pick],
  );
  const message = (text: string) =>
    tx(text, vietnameseMessages.get(text) ?? 'Không thể tìm địa điểm lúc này. Vui lòng thử lại.');
  const search = useGoongSearch(
    ready && (showSearch || keepSearch) && mapActive,
    initialQuery,
    getCenter,
    resultCards,
    queryContext,
    explore,
    (showSearch || keepSearch) && mapActive,
    explore ? exploreFilters : undefined,
  );
  // Parents may pass new callbacks on every render. Refs keep the map and its markers stable.
  const catalogDetails = useRef(onCatalogDetails),
    centerChange = useRef(onCenterChange);
  useEffect(() => {
    catalogDetails.current = onCatalogDetails;
    centerChange.current = onCenterChange;
  }, [onCatalogDetails, onCenterChange]);
  const reportsCenter = Boolean(onCenterChange);
  useEffect(() => {
    if (ready && mapActive && reportsCenter) centerChange.current?.(getCenter());
  }, [ready, mapActive, reportsCenter, getCenter]);
  const { selectResolved: setSelectedPlace, category, changeCategory } = search;
  useEffect(() => {
    if (!categoryFiltersEnabled && category !== 'all') changeCategory('all');
  }, [categoryFiltersEnabled, category, changeCategory]);
  const [catalogFocus, setCatalogFocus] = useState<{ place: CatalogPlace }>();
  const focused =
    showSearch && search.places.some(({ place }) => place === catalogFocus?.place)
      ? catalogFocus
      : undefined;
  function focusCatalog(place: CatalogPlace, goongId?: string) {
    const instance = map.current;
    if (!instance || !ready || !hasPoint(place)) {
      onCatalogDetails?.(place, goongId);
      return;
    }
    setSelectedPlace(null);
    setCatalogFocus({ place });
    instance.flyTo({ center: [place.lng, place.lat], zoom: 16, padding: instance.getPadding() });
  }
  const selectResolved = useCallback(
    (place: SelectedPlace) => {
      setCatalogFocus(undefined);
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
          .setPopup(
            popup(
              place,
              tx('Open in Goong Maps ↗', 'Mở trong Goong Maps ↗'),
              tx('Details', 'Chi tiết'),
              onPlaceDetails,
            ),
          )
          .addTo(instance);
        marker.current.togglePopup();
      }
      onSelectPlace?.(place);
    },
    [setSelectedPlace, onSelectPlace, tx, onPlaceDetails],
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
    instance.on('moveend', () => {
      setMoved(true);
      centerChange.current?.(getCenter());
    });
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
  }, [applyMapPadding, getCenter]);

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

  // Runs after the padding effect, so a pin opened together with a wider panel stays visible.
  const focusedPin = useRef<string | null>(null),
    clickedPin = useRef<string | null>(null);
  useEffect(() => {
    const instance = map.current;
    if (!ready || !instance || focusedPin.current === selectedPinId) return;
    const pin = discoveryPins?.find((item) => item.id === selectedPinId);
    // A selected pin can arrive later than its id. Wait for it instead of skipping the move.
    if (selectedPinId && !pin) return;
    focusedPin.current = selectedPinId;
    const alreadyMoved = clickedPin.current === selectedPinId;
    clickedPin.current = null;
    if (pin && hasPoint(pin) && !alreadyMoved)
      instance.flyTo({ center: [pin.lng, pin.lat], zoom: 14, padding: instance.getPadding() });
  }, [ready, discoveryPins, selectedPinId]);

  useEffect(() => {
    if (!ready || !map.current || !discoveryPins) return;
    const instance = map.current;
    const markers = discoveryPins.map((pin) => {
      const element = document.createElement('button');
      element.className = pin.id === selectedPinId ? 'vietnam-place-marker' : 'vietnam-poi-marker';
      element.type = 'button';
      element.textContent = pin.id === selectedPinId ? '★' : '●';
      element.setAttribute('aria-label', tx(`Map pin ${pin.name}`, `Ghim bản đồ ${pin.name}`));
      element.addEventListener('click', () => {
        clickedPin.current = pin.id;
        instance.flyTo({ center: [pin.lng, pin.lat], zoom: 14, padding: instance.getPadding() });
        onSelectPin?.(pin.id);
      });
      return new maplibregl.Marker({ element }).setLngLat([pin.lng, pin.lat]).addTo(instance);
    });
    return () => {
      markers.forEach((item) => item.remove());
    };
  }, [ready, discoveryPins, selectedPinId, onSelectPin, tx]);
  useEffect(() => {
    if (!ready || !map.current || discoveryPins || !explore || !showSearch) return;
    const instance = map.current;
    const markers = search.places
      .filter(({ place }) => hasPoint(place))
      .map(({ place, goongId }) => {
        const element = document.createElement('button');
        element.className =
          focused?.place === place ? 'vietnam-place-marker' : 'vietnam-poi-marker';
        element.type = 'button';
        element.textContent = '●';
        element.setAttribute(
          'aria-label',
          tx(`Map pin ${place.name}`, `Ghim bản đồ ${place.name}`),
        );
        element.addEventListener('click', () => catalogDetails.current?.(place, goongId));
        const pin = new maplibregl.Marker({ element })
          .setLngLat([place.lng, place.lat])
          .addTo(instance);
        if (focused?.place === place) {
          pin.setPopup(
            popup(place, '', tx('Details', 'Chi tiết'), () =>
              catalogDetails.current?.(place, goongId),
            ),
          );
          pin.togglePopup();
        }
        return pin;
      });
    return () => {
      markers.forEach((item) => item.remove());
    };
  }, [ready, discoveryPins, explore, search.places, showSearch, tx, focused]);
  useEffect(() => {
    if (!ready || !map.current || discoveryPins || !showSearch) return;
    const instance = map.current;
    const markers = search.pois.map((place) => {
      const element = document.createElement('button');
      element.className = 'vietnam-poi-marker';
      element.type = 'button';
      element.textContent = '●';
      element.setAttribute(
        'aria-label',
        tx(`Show ${place.name} on map`, `Hiện ${place.name} trên bản đồ`),
      );
      element.addEventListener('click', () => selectResolved(place));
      return new maplibregl.Marker({ element }).setLngLat([place.lng, place.lat]).addTo(instance);
    });
    return () => {
      markers.forEach((item) => item.remove());
    };
  }, [ready, discoveryPins, search.pois, selectResolved, showSearch, tx]);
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
    resultCards &&
    onDemoDetails &&
    !exploreFilters?.priceLimit &&
    !exploreFilters?.excludedAllergens.length &&
    !exploreFilters?.region
      ? matchDemoPlaces(search.query).filter((place) =>
          exploreFilters?.kinds.length
            ? exploreFilters.kinds.includes(place.kind)
            : !demoKind || place.kind === demoKind,
        )
      : [];
  const detailsLabel = (name: string) => tx(`Details for ${name}`, `Chi tiết ${name}`);
  const details = tx('Details', 'Chi tiết');
  const add = tx(addLabel, 'Thêm vào chuyến đi');
  const demoCards = matches.map((place) => (
    <li key={place.id} className="goong-demo-place">
      <span className="goong-place-photo">
        <img src={place.photoUrls[0]} alt="" />
      </span>
      <div className="goong-demo-place-copy">
        <strong>{place.name}</strong>
        <small>{place.address}</small>
        <small className="goong-category">{tx('Demo place', 'Địa điểm mẫu')}</small>
      </div>
      <div className="goong-place-actions">
        <button
          type="button"
          className="goong-details-place"
          aria-label={detailsLabel(place.name)}
          onClick={() => onDemoDetails?.(place)}
        >
          {details}
        </button>
        {onAddDemoPlace && (
          <button type="button" className="goong-add-place" onClick={() => onAddDemoPlace(place)}>
            {add}
          </button>
        )}
      </div>
    </li>
  ));
  const goongCards = search.pois.map((place) => (
    <li key={place.id} className={search.selected?.id === place.id ? 'is-selected' : ''}>
      {resultCards && (
        <span className="goong-place-photo">
          <img src={placeGlyph} alt="" />
          <small>{tx('Photo unavailable', 'Chưa có ảnh')}</small>
        </span>
      )}
      <button
        type="button"
        className={resultCards ? 'place-map-action' : undefined}
        aria-label={tx(`Show ${place.name} on map`, `Hiện ${place.name} trên bản đồ`)}
        onClick={() => selectResolved(place)}
      >
        <strong>{place.name}</strong>
        <small>{place.address}</small>
        <small className="goong-category">{place.category} · Goong</small>
      </button>
      {resultCards && (onPlaceDetails || onAddPlace) && (
        <div className="goong-place-actions">
          {onPlaceDetails && (
            <button
              type="button"
              className="goong-details-place"
              aria-label={detailsLabel(place.name)}
              onClick={() => onPlaceDetails(place)}
            >
              {details}
            </button>
          )}
          {onAddPlace && (
            <button type="button" className="goong-add-place" onClick={() => onAddPlace(place)}>
              {add}
            </button>
          )}
        </div>
      )}
    </li>
  ));
  const { catalog, places } = search;
  const hasResults = places.length > 0 || goongCards.length > 0 || demoCards.length > 0;
  const catalogStatus = () => {
    if (catalog.error) return message(catalog.error);
    if (catalog.busy || !catalog.page)
      return tx('Searching the ViVu catalog…', 'Đang tìm trong danh mục ViVu…');
    if (catalog.total)
      return tx(
        `Showing ${catalog.items.length} of ${catalog.total} catalog places`,
        `Đang hiện ${catalog.items.length} trên ${catalog.total} địa điểm trong danh mục`,
      );
    return places.length
      ? tx('Catalog places found through Goong.', 'Địa điểm trong danh mục tìm thấy qua Goong.')
      : tx(
          'No matching places in the ViVu catalog.',
          'Không có địa điểm phù hợp trong danh mục ViVu.',
        );
  };
  const goongStatus =
    search.status ||
    (explore && search.failed
      ? 'Some place details could not load. Search this area to retry.'
      : '');
  return (
    <div className="vietnam-map">
      <div
        ref={container}
        className="vietnam-map-canvas"
        aria-label={tx('Interactive Vietnam map', 'Bản đồ Việt Nam tương tác')}
        aria-busy={!ready && !mapError}
      />
      {routeLabel && <span className="itinerary-route-label">{routeLabel}</span>}
      {!hideSidebar && (
        <>
          <section
            className={`vietnam-map-search ${resultCards ? 'vietnam-map-search--cards' : ''} ${sidebarOpen ? '' : 'vietnam-map-search--collapsed'}`}
            aria-label={tx('Find places with Goong', 'Tìm địa điểm với Goong')}
          >
            {header ?? <h1>{tx('Explore Vietnam', 'Khám phá Việt Nam')}</h1>}
            {showSearch && (
              <>
                <label htmlFor="vietnam-place-search">{tx('Find a place', 'Tìm địa điểm')}</label>
                <input
                  id="vietnam-place-search"
                  role={resultCards ? 'searchbox' : 'combobox'}
                  aria-label={tx('Search Vietnam places', 'Tìm địa điểm ở Việt Nam')}
                  aria-autocomplete={resultCards ? undefined : 'list'}
                  aria-expanded={
                    resultCards
                      ? undefined
                      : search.category === 'all' && search.suggestions.length > 0
                  }
                  aria-controls={resultCards ? undefined : 'vietnam-place-results'}
                  aria-activedescendant={active >= 0 ? `vietnam-place-${active}` : undefined}
                  value={search.query}
                  maxLength={explore ? 200 : 120}
                  placeholder={tx(
                    'Search restaurants, cafes, landmarks…',
                    'Tìm nhà hàng, quán cà phê, địa danh…',
                  )}
                  onChange={(event) => {
                    setActive(-1);
                    search.changeQuery(event.target.value);
                    onExploreQuery?.(event.target.value, demoKind);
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
                  aria-label={tx('Place categories', 'Loại địa điểm')}
                  aria-describedby={categoryFiltersEnabled ? undefined : 'category-filter-notice'}
                >
                  {categories.map(([value, label, kind]) => (
                    <button
                      key={value}
                      aria-pressed={
                        exploreFilters?.kinds.includes(kind) ?? search.category === value
                      }
                      disabled={!categoryFiltersEnabled}
                      onClick={() => {
                        const clear = search.category === value;
                        setActive(-1);
                        search.changeCategory(clear ? 'all' : value);
                        onExploreQuery?.(search.query, clear ? undefined : kind);
                      }}
                    >
                      {tx(label, exploreKindTranslations[kind].vi)}
                    </button>
                  ))}
                </div>
                {exploreFilters &&
                  (exploreFilters.region ||
                    exploreFilters.priceLimit ||
                    exploreFilters.excludedAllergens.length > 0) && (
                    <p>
                      {describeActiveFilters(exploreFilters, language === 'vi' ? 1 : 0).join(' · ')}{' '}
                      <button type="button" className="explore-back-btn" onClick={onClearFilters}>
                        {tx('Clear filters', 'Xóa bộ lọc')}
                      </button>
                    </p>
                  )}
                {!categoryFiltersEnabled && (
                  <small id="category-filter-notice" className="category-filter-notice">
                    {tx(
                      'Category filters are not available yet.',
                      'Chưa thể lọc theo loại địa điểm.',
                    )}
                  </small>
                )}
                <button
                  className="vietnam-search-area"
                  aria-label={tx('Search this area', 'Tìm trong khu vực này')}
                  disabled={!ready || search.busy || !search.searchable}
                  onClick={() => {
                    setActive(-1);
                    setMoved(false);
                    search.refresh();
                  }}
                >
                  {tx('Search this area', 'Tìm trong khu vực này')}
                  {moved ? ' ↻' : ''}
                </button>
                {!explore && search.category !== 'all' && (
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
                {explore && (
                  <>
                    <p role="status">{catalogStatus()}</p>
                    {catalog.error && (
                      <button type="button" className="vietnam-search-area" onClick={catalog.retry}>
                        {tx('Retry catalog', 'Thử lại danh mục')}
                      </button>
                    )}
                  </>
                )}
                {goongStatus && <p role="status">{message(goongStatus)}</p>}
                {explore && search.failed && (
                  <button type="button" className="vietnam-search-area" onClick={search.refresh}>
                    {tx('Retry Goong', 'Thử lại Goong')}
                  </button>
                )}
                {explore && hasResults && (
                  <div className="vietnam-poi-results">
                    {places.length > 0 && (
                      <section aria-label={tx('ViVu catalog', 'Danh mục ViVu')}>
                        <h2 style={sourceHeadingStyle}>{tx('ViVu catalog', 'Danh mục ViVu')}</h2>
                        <ul style={sourceListStyle}>
                          {places.map(({ place, goongId }) => (
                            <li
                              key={place.id}
                              className={focused?.place === place ? 'is-selected' : undefined}
                            >
                              <CatalogPhoto
                                urls={place.photoUrls}
                                missingLabel={tx('Photo unavailable', 'Chưa có ảnh')}
                              />
                              <button
                                type="button"
                                className="place-map-action"
                                aria-label={
                                  ready && hasPoint(place)
                                    ? tx(
                                        `Show ${place.name} on map`,
                                        `Hiện ${place.name} trên bản đồ`,
                                      )
                                    : place.name
                                }
                                onClick={() => focusCatalog(place, goongId)}
                              >
                                <strong>{place.name}</strong>
                                <small>
                                  {place.address ||
                                    place.region ||
                                    tx('Address unknown', 'Chưa rõ địa chỉ')}
                                </small>
                                <small className="goong-category">
                                  {tx(
                                    exploreKindTranslations[place.kind].en,
                                    exploreKindTranslations[place.kind].vi,
                                  )}{' '}
                                  · ViVu
                                </small>
                              </button>
                              <div className="goong-place-actions">
                                <button
                                  type="button"
                                  className="goong-details-place"
                                  aria-label={detailsLabel(place.name)}
                                  onClick={() => onCatalogDetails?.(place, goongId)}
                                >
                                  {details}
                                </button>
                                {onAddCatalogPlace && hasPoint(place) && (
                                  <button
                                    type="button"
                                    className="goong-add-place"
                                    onClick={() =>
                                      onAddCatalogPlace({
                                        name: place.name,
                                        lat: place.lat,
                                        lng: place.lng,
                                      })
                                    }
                                  >
                                    {add}
                                  </button>
                                )}
                              </div>
                            </li>
                          ))}
                        </ul>
                        {catalog.hasMore && !catalog.error && (
                          <button
                            type="button"
                            className="goong-details-place"
                            disabled={catalog.busy}
                            onClick={catalog.loadMore}
                          >
                            {tx('Show more places', 'Xem thêm địa điểm')}
                          </button>
                        )}
                      </section>
                    )}
                    {goongCards.length > 0 && (
                      <section aria-label={tx('Goong suggestions', 'Gợi ý từ Goong')}>
                        <h2 style={sourceHeadingStyle}>
                          {tx('Goong suggestions', 'Gợi ý từ Goong')}
                        </h2>
                        <small>
                          {tx(
                            'Live map results · Not checked against filters or allergy requirements.',
                            'Kết quả bản đồ · Chưa kiểm tra theo bộ lọc hoặc yêu cầu dị ứng.',
                          )}
                        </small>
                        <ul style={sourceListStyle}>{goongCards}</ul>
                      </section>
                    )}
                    {demoCards.length > 0 && (
                      <section aria-label={tx('Demo places', 'Địa điểm mẫu')}>
                        <h2 style={sourceHeadingStyle}>{tx('Demo places', 'Địa điểm mẫu')}</h2>
                        <ul style={sourceListStyle}>{demoCards}</ul>
                      </section>
                    )}
                  </div>
                )}
                {!explore && hasResults && (
                  <ul className="vietnam-poi-results" aria-label="Nearby places">
                    {demoCards}
                    {goongCards}
                  </ul>
                )}
                {search.selected && !resultCards && (
                  <article className="vietnam-selected-place" aria-label="Selected place">
                    <h2>{search.selected.name}</h2>
                    <p>{search.selected.address}</p>
                    <small>{search.selected.category} · Source: Goong</small>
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
                {!explore &&
                  !search.status &&
                  !search.selected &&
                  !search.suggestions.length &&
                  !search.pois.length &&
                  !matches.length && (
                    <p>Search for a place or choose a category to explore this area.</p>
                  )}
                {!explore && (
                  <small className="vietnam-map-source">
                    Places by Goong · Prices, ratings and update times unavailable.
                  </small>
                )}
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
        <div
          className="explore-map-pin-strip"
          role="group"
          aria-label={tx('Places on the map', 'Ghim địa điểm trên bản đồ')}
        >
          {discoveryPins.map((pin) => (
            <button
              key={pin.id}
              type="button"
              className={`explore-map-pin-chip ${pin.id === selectedPinId ? 'is-selected' : ''}`}
              aria-label={tx(`Map pin ${pin.name}`, `Ghim bản đồ ${pin.name}`)}
              aria-pressed={pin.id === selectedPinId}
              onClick={() => onSelectPin?.(pin.id)}
            >
              📍 {pin.name}
            </button>
          ))}
        </div>
      )}
      <div className="vietnam-map-controls">
        <button aria-label={tx('Zoom in', 'Phóng to')} onClick={() => map.current?.zoomIn()}>
          +
        </button>
        <button aria-label={tx('Zoom out', 'Thu nhỏ')} onClick={() => map.current?.zoomOut()}>
          −
        </button>
        <button
          aria-label={tx('Reset map view', 'Về vị trí mặc định')}
          onClick={() => map.current?.flyTo({ center: [hanoi.lng, hanoi.lat], zoom: 13 })}
        >
          ⌖
        </button>
      </div>
      {mapError && (
        <p className="vietnam-map-error" role="status">
          {message(mapError)}
        </p>
      )}
    </div>
  );
}
