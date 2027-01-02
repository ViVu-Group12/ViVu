import { VietnamMapSlot as VietnamMap } from '../map/PersistentVietnamMap';
import { useI18n } from '../i18n/useI18n';
import { TripAssistant } from './TripAssistant';
import { Discovery as NaturalDiscovery } from '../discovery/Discovery';
import { TripMapHeader } from './TripMapHeader';
import type { SelectedPlace } from '../map/VietnamMap';
import ratingStar from '../assets/traveler/ce309.svg';
import collapseArrow from '../assets/itinerary/IconCollapseArrow.svg';
import { useCallback, useRef, useState } from 'react';
import { ExploreDiscoveryPanel } from '../explore/ExploreDiscoveryPanel';
import type { CatalogPlace } from '../explore/catalogPlace';
import type { DemoPlace } from '../explore/demoPlaces';
import {
  emptySharedFilters,
  fromNaturalFilters,
  toNaturalFilters,
  type SharedDiscoveryFilters,
} from '../explore/sharedDiscoveryState';
import type { SearchResult } from '../../../api/src/discovery/types';
import { designPlaces } from './destinations';
import type { DesignPlace } from './destinations';
import { useFeatureNotice } from './futureFeature';
import searchIcon from '../assets/traveler/a585e.svg';
type Props = {
  onDetails: (place: DesignPlace) => void;
  onExplore: () => void;
  onItinerary: () => void;
  onAdd: (place: DesignPlace) => void;
  tripTitle?: string;
  tripDestination?: string;
  tripDays?: number;
  tripTimezone?: string;
  activityCount?: number;
  initialQuery?: string;
  queryContext?: string;
  onSelectPlace?: (place: SelectedPlace) => void;
  onAddPlace?: (
    place: Pick<SelectedPlace, 'name'> & Partial<Pick<SelectedPlace, 'lat' | 'lng'>>,
  ) => void;
};
export function DesignPreview() {
  return (
    <p className="design-preview">
      Figma design preview · Example places and prices. Live discovery is being worked on for Sprint
      2.
    </p>
  );
}
export function Destinations({ onDetails, onExplore, initialQuery = '' }: Props) {
  const [query, setQuery] = useState(initialQuery),
    [region, setRegion] = useState('All Regions');
  const list = designPlaces.filter(
    (p) =>
      (region === 'All Regions' || p.region === region) &&
      `${p.title} ${p.category} ${p.region}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <main className="planner-page destinations-page">
      <div className="planner-page-heading">
        <div>
          <h1>Curated Vietnam Destinations</h1>
          <p>Explore handpicked regions, landmarks and local hidden gems ready for your map.</p>
        </div>
        <label className="destination-search">
          <img src={searchIcon} alt="" />
          <input
            type="search"
            aria-label="Search destinations"
            placeholder="Search cities, beaches, heritage…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      <div className="destination-filters">
        {['All Regions', 'Central Coast', 'Northern Bay', 'Heritage Towns', 'Highlands'].map(
          (name) => (
            <button
              key={name}
              className={region === name ? 'selected' : ''}
              aria-pressed={region === name}
              onClick={() => setRegion(name)}
            >
              {name}
            </button>
          ),
        )}
        <span>Showing {list.length} curated destinations</span>
      </div>
      <div className="destination-grid">
        {list.map((place) => (
          <article key={place.id} className="destination-card">
            <div className="destination-cover">
              <img src={place.photo} alt="" />
              <span>{place.category}</span>
            </div>
            <div className="destination-copy">
              <div>
                <h2>{place.title}</h2>
                <span className="destination-rating">
                  <img src={ratingStar} alt="" /> {place.rating}
                </span>
              </div>
              <p>{place.description}</p>
              <div>
                <small>{place.price}</small>
                <button className="planner-secondary" onClick={() => onDetails(place)}>
                  Details
                </button>
                <button className="planner-primary" onClick={onExplore}>
                  Explore Map
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
      {!list.length && (
        <div className="planner-empty">
          <h2>No destinations match</h2>
          <button
            className="planner-outline"
            onClick={() => {
              setQuery('');
              setRegion('All Regions');
            }}
          >
            Clear filters
          </button>
        </div>
      )}
      <DesignPreview />
    </main>
  );
}
export function Explore({
  onItinerary,
  tripTitle = 'Explore Vietnam',
  tripDestination = 'Vietnam',
  tripDays,
  tripTimezone,
  activityCount,
  initialQuery = '',
  queryContext,
  onSelectPlace,
  onAddPlace,
  discoveryAnchor = '',
  onUseDiscoveryArea,
}: Props & {
  discoveryAnchor?: string;
  onUseDiscoveryArea?: (area: string) => void;
}) {
  const [mode, setMode] = useState<'collapsed' | 'search' | 'catalog'>('collapsed');
  const expanded = mode === 'catalog';
  const [goongDetails, setGoongDetails] = useState<SelectedPlace | null>(null);
  const [center, setCenter] = useState<{ lat: number; lng: number }>();
  const [externalPin, setExternalPin] = useState<SelectedPlace>();
  const [mapped, setMapped] = useState<{ place: CatalogPlace; goongId?: string }>();
  const [fromSearch, setFromSearch] = useState(false);
  const { pick } = useI18n();
  const toggleLabel =
    mode === 'collapsed'
      ? pick('Expand places panel', 'Mở bảng địa điểm')
      : expanded
        ? pick('Collapse places panel', 'Thu gọn bảng địa điểm')
        : pick('Filters & place details', 'Bộ lọc và chi tiết địa điểm');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [catalogOpened, setCatalogOpened] = useState(false);
  const [places, setPlaces] = useState<CatalogPlace[]>([]);
  const [sharedFilters, setSharedFilters] = useState<SharedDiscoveryFilters>(() => ({
    ...emptySharedFilters(),
    q: initialQuery || (tripDestination === 'Vietnam' ? '' : tripDestination),
  }));

  const [activeSource, setActiveSource] = useState<'catalog' | 'ai'>('catalog');
  const nextMode = expanded
    ? 'collapsed'
    : mode === 'collapsed' && activeSource !== 'ai'
      ? 'search'
      : 'catalog';
  const [aiResult, setAiResult] = useState<SearchResult | null>(null);
  const [aiFailedMessage, setAiFailedMessage] = useState('');
  const stateRevisionRef = useRef(0);
  const bumpRevision = useCallback(() => {
    stateRevisionRef.current += 1;
    return stateRevisionRef.current;
  }, []);
  function openSearchDetails(place: SelectedPlace | DemoPlace | CatalogPlace) {
    setMapped(undefined);
    setFromSearch(true);
    setCatalogOpened(true);
    setMode('catalog');
    setSelectedId('source' in place ? null : place.id);
    setGoongDetails('source' in place ? place : null);
  }

  function backToSearch() {
    setMapped(undefined);
    setSelectedId(null);
    setGoongDetails(null);
    setFromSearch(false);
    setMode('search');
  }
  const header = (
    <TripMapHeader
      summary={{
        title: tripTitle,
        destination: tripDestination,
        dayCount: tripDays,
        timezone: tripTimezone,
        activityCount,
      }}
      activeView="recommended"
      onItinerary={onItinerary}
    />
  );
  const external = goongDetails ?? externalPin;
  const highlighted = external ? { ...external, id: 'external:' + external.id } : mapped?.place;
  const pins = highlighted
    ? [highlighted, ...places.filter((pin) => pin.id !== highlighted.id)]
    : places;
  const naturalFilters = toNaturalFilters(sharedFilters);
  return (
    <main className="discovery-map" aria-label="Explore map">
      <VietnamMap
        initialQuery={initialQuery || (tripDestination === 'Vietnam' ? '' : tripDestination)}
        resultCards
        categoryFiltersEnabled
        queryContext={queryContext}
        leftPadding={expanded ? 840 : mode === 'search' ? 448 : 0}
        showSearch={mode === 'search'}
        hideSidebar={mode !== 'search'}
        exploreFilters={sharedFilters}
        keepSearch={fromSearch && activeSource === 'catalog'}
        onClearFilters={() => {
          bumpRevision();
          setSharedFilters(emptySharedFilters());
          setActiveSource('catalog');
          setAiFailedMessage('');
        }}
        onCenterChange={setCenter}
        onExploreQuery={(q, kind) => {
          bumpRevision();

          setActiveSource('catalog');
          setAiFailedMessage('');
          setSharedFilters((previous) => ({
            ...previous,
            q,
            kinds:
              previous.kinds.length > 1
                ? !kind
                  ? previous.kinds
                  : previous.kinds.includes(kind)
                    ? previous.kinds.filter((value) => value !== kind)
                    : [...previous.kinds, kind]
                : kind
                  ? [kind]
                  : [],
            terms: q.trim() ? [q.trim()] : [],
          }));
        }}
        onCatalogDetails={(place, goongId) => {
          openSearchDetails(place);
          setMapped({ place, goongId });
        }}
        onPlaceDetails={openSearchDetails}
        onDemoDetails={openSearchDetails}
        onAddDemoPlace={onAddPlace}
        discoveryPins={expanded ? pins : undefined}
        selectedPinId={expanded ? (highlighted?.id ?? selectedId) : null}
        onSelectPin={(id) => {
          if (highlighted?.id === id) return;
          setMapped(undefined);
          setGoongDetails(null);
          setFromSearch(false);
          setSelectedId(id);
        }}
        onSelectPlace={onSelectPlace}
        onAddPlace={onAddPlace}
        header={header}
      />
      {catalogOpened && (
        <ExploreDiscoveryPanel
          hidden={!expanded}
          detailOnly={fromSearch}
          header={header}
          initialQuery={initialQuery}
          selectedId={selectedId}
          onSelect={(id) => {
            if (id === null && fromSearch) backToSearch();
            else setSelectedId(id);
          }}
          center={center}
          onGoongPin={setExternalPin}
          goongId={mapped?.goongId}
          goongPlace={goongDetails}
          onAddPlace={onAddPlace}
          onPlaces={setPlaces}
          onClose={backToSearch}
          sharedFilters={sharedFilters}
          onSharedFiltersChange={(next) => {
            bumpRevision();

            setSharedFilters(next);
            setAiFailedMessage('');
            setActiveSource('catalog');
          }}
          activeSource={activeSource}
          aiResult={aiResult}
          aiFailedMessage={aiFailedMessage}
          onUseArea={onUseDiscoveryArea}
        />
      )}
      <button
        type="button"
        className={`explore-expand-launcher explore-stage-${mode}`}
        aria-expanded={mode !== 'collapsed'}
        aria-label={toggleLabel}
        title={toggleLabel}
        onClick={() => {
          setGoongDetails(null);
          setMapped(undefined);
          setSelectedId(null);
          setFromSearch(false);
          if (nextMode === 'catalog') setCatalogOpened(true);
          setMode(nextMode);
        }}
      >
        <img src={collapseArrow} alt="" />
      </button>
      <TripAssistant context={tripDays ? `${tripTitle} · ${tripDays} Days` : tripTitle}>
        <NaturalDiscovery
          key={discoveryAnchor}
          anchor={discoveryAnchor}
          initialQuestion={initialQuery}
          onUseArea={(area) => onUseDiscoveryArea?.(area)}
          sharedFilters={naturalFilters}
          onSharedFiltersChange={(next, options) => {
            setSharedFilters(fromNaturalFilters(next));
            if (!options?.fromAi) {
              setAiFailedMessage('');
            }
          }}
          onAiResult={(result, meta) => {
            if (mode === 'search' && (meta.failed || result)) {
              setCatalogOpened(true);
              setMode('catalog');
            }
            setSharedFilters(fromNaturalFilters(meta.filters));
            if (meta.failed) {
              setAiFailedMessage(meta.errorMessage || 'Discovery request failed.');
              setAiResult(result);
              setActiveSource('ai');
            } else if (result) {
              setAiFailedMessage('');
              setAiResult(result);
              setActiveSource('ai');
            } else {
              setAiFailedMessage('');
              setAiResult(null);
              setActiveSource('catalog');
            }
          }}
          stateRevisionRef={stateRevisionRef}
          onBumpRevision={bumpRevision}
        />
      </TripAssistant>
    </main>
  );
}
export function PlaceDetail({
  place,
  onExplore,
  onAdd,
  onDetails,
}: {
  place: DesignPlace;
  onDetails: (place: DesignPlace) => void;
  onExplore: () => void;
  onAdd: (place: DesignPlace) => void;
}) {
  const showFeature = useFeatureNotice();
  return (
    <main className="planner-page place-detail-page">
      <div className="place-detail-toolbar">
        <button className="planner-back" onClick={onExplore}>
          ← Back to Explore Map · Da Nang, Vietnam
        </button>
        <div>
          <button className="planner-secondary" onClick={() => showFeature('reviews')}>
            Report Issue / Bug
          </button>
          <button className="planner-secondary" onClick={() => showFeature('saved')}>
            ♡ Save
          </button>
        </div>
      </div>
      <div className="place-detail-grid">
        <div>
          <section className="place-banner">
            <img src={place.photo} alt="" />
            <div>
              <h1>{place.subtitle}</h1>
              <p>Vietnam · {place.category}</p>
            </div>
            <span>
              <img src={ratingStar} alt="" /> {place.rating} · Example rating
            </span>
          </section>
          <section className="planner-surface">
            <h2>About this destination</h2>
            <p>{place.description}</p>
            <div className="place-facts">
              {[
                ['Opening Hours', 'See verified venue details'],
                ['Visit type', place.category],
                ['Admission', place.price],
                ['Suggested Stay', place.duration],
              ].map(([label, value]) => (
                <div key={label}>
                  <small>{label}</small>
                  <span>{value}</span>
                </div>
              ))}
            </div>
          </section>
          <section className="planner-surface">
            <h2>Traveler Reviews</h2>
            <p>Reviews and review summaries are being worked on for Sprint 3.</p>
            <button className="planner-outline" onClick={() => showFeature('reviews')}>
              View Reviews
            </button>
          </section>
          <DesignPreview />
        </div>
        <aside>
          <section className="planner-surface">
            <h2>Official Venue Contact</h2>
            <div className="place-contact">
              <button className="planner-outline" onClick={() => showFeature('contact')}>
                Visit Website ↗
              </button>
              <button className="planner-secondary" onClick={() => showFeature('contact')}>
                Call Venue
              </button>
            </div>
            <small>Verified contact details will be available with live discovery.</small>
          </section>
          <section className="planner-surface">
            <h2>Add to Your Trip</h2>
            <p>Choose a saved trip, then confirm its activity details.</p>
            <label>
              Suggested Stay
              <input readOnly value={place.duration} />
            </label>
            <button className="planner-primary" onClick={() => onAdd(place)}>
              + Add to Day 1 Itinerary
            </button>
          </section>
          <section className="planner-surface">
            <h2>Near You on Your Map</h2>
            {designPlaces
              .filter((p) => p.id !== place.id)
              .slice(0, 3)
              .map((p) => (
                <button className="place-nearby" key={p.id} onClick={() => onDetails(p)}>
                  <span>{p.subtitle}</span>
                  <small>
                    <img src={ratingStar} alt="" /> {p.rating}
                  </small>
                </button>
              ))}
          </section>
        </aside>
      </div>
    </main>
  );
}
