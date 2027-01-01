import { VietnamMapSlot as VietnamMap } from '../map/PersistentVietnamMap';
import { TripAssistant } from './TripAssistant';
import { Discovery as NaturalDiscovery } from '../discovery/Discovery';
import { TripMapHeader } from './TripMapHeader';
import type { SelectedPlace } from '../map/VietnamMap';
import ratingStar from '../assets/traveler/ce309.svg';
import collapseArrow from '../assets/itinerary/IconCollapseArrow.svg';
import { useCallback, useRef, useState } from 'react';
import { ExploreDiscoveryPanel } from '../explore/ExploreDiscoveryPanel';
import type { CatalogPlace } from '../explore/ExploreDiscoveryPanel';
import type { DemoPlace } from '../explore/demoPlaces';
import {
  emptySharedFilters,
  fromNaturalFilters,
  toNaturalFilters,
  type SharedDiscoveryFilters,
} from '../explore/sharedDiscoveryState';
import type { SearchResult } from '../../../api/src/discovery/types';
import { CatalogReviews } from '../reviews/CatalogReviews';
import { useCatalogData, UUID_RE } from '../explore/useCatalogData';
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
  openCatalog?: boolean;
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
  onExpired,
  onItinerary,
  tripTitle = 'Explore Vietnam',
  tripDestination = 'Vietnam',
  tripDays,
  tripTimezone,
  activityCount,
  initialQuery = '',
  openCatalog = false,
  queryContext,
  onSelectPlace,
  onAddPlace,
  discoveryAnchor = '',
  onUseDiscoveryArea,
}: Props & {
  onExpired?: () => void;
  discoveryAnchor?: string;
  onUseDiscoveryArea?: (area: string) => void;
}) {
  const [mode, setMode] = useState<'collapsed' | 'search' | 'catalog'>(
    openCatalog ? 'catalog' : 'collapsed',
  );
  const expanded = mode === 'catalog';
  const [goongDetails, setGoongDetails] = useState<SelectedPlace | null>(null);
  const [fromSearch, setFromSearch] = useState(false);
  const toggleLabel =
    mode === 'collapsed'
      ? 'Expand places panel'
      : expanded
        ? 'Collapse places panel'
        : 'Filters & place details';
  const nextMode = mode === 'collapsed' ? 'search' : expanded ? 'collapsed' : 'catalog';
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [catalogOpened, setCatalogOpened] = useState(openCatalog);
  const [places, setPlaces] = useState<CatalogPlace[]>([]);
  const [sharedFilters, setSharedFilters] = useState<SharedDiscoveryFilters>(() => ({
    ...emptySharedFilters(),
    q: initialQuery,
  }));
  const [activeSource, setActiveSource] = useState<'catalog' | 'ai'>('catalog');
  const [aiResult, setAiResult] = useState<SearchResult | null>(null);
  const [aiFailedMessage, setAiFailedMessage] = useState('');
  const stateRevisionRef = useRef(0);
  const bumpRevision = useCallback(() => {
    stateRevisionRef.current += 1;
    return stateRevisionRef.current;
  }, []);
  function openSearchDetails(place: SelectedPlace | DemoPlace) {
    setFromSearch(true);
    setCatalogOpened(true);
    setMode('catalog');
    setSelectedId('source' in place ? null : place.id);
    setGoongDetails('source' in place ? place : null);
  }

  function backToSearch() {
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
        onPlaceDetails={openSearchDetails}
        onDemoDetails={openSearchDetails}
        onAddDemoPlace={onAddPlace}
        discoveryPins={expanded ? places : undefined}
        selectedPinId={expanded ? selectedId : null}
        onSelectPin={(id) => {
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
          onExpired={onExpired}
          hidden={!expanded}
          header={header}
          initialQuery={initialQuery}
          selectedId={selectedId}
          onSelect={(id) => {
            if (id === null && fromSearch) backToSearch();
            else setSelectedId(id);
          }}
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
          if (fromSearch) setSelectedId(null);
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
function DestinationReviews({
  onExpired,
  catalog,
  onExplore,
}: {
  onExpired?: () => void;
  catalog: DesignPlace['catalog'];
  onExplore: (query: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const params = new URLSearchParams({
    q: catalog.name,
    region: catalog.region,
    kind: 'DESTINATION',
  });
  const [result, retry] = useCatalogData<{ items: CatalogPlace[]; total: number }>(
    open ? '/v1/discovery/records?' + params : null,
    onExpired,
  );
  if (!open) {
    return (
      <button className="planner-outline" onClick={() => setOpen(true)}>
        View Reviews
      </button>
    );
  }
  if (result.state === 'error') {
    return (
      <div role="alert">
        Could not load the destination. <button onClick={retry}>Try again</button>
      </div>
    );
  }
  if (result.state !== 'ready') return <p role="status">Finding the destination…</p>;

  const { items, total } = result.data;
  const matches = items.filter(
    (item) =>
      item.name === catalog.name && item.region === catalog.region && item.kind === 'DESTINATION',
  );
  if (total !== items.length || matches.length !== 1 || !UUID_RE.test(matches[0].id)) {
    return (
      <>
        <p>
          We couldn’t match this destination to a single listing. Choose a place in Explore to see
          its reviews.
        </p>
        <button className="planner-outline" onClick={() => onExplore(catalog.name)}>
          Search Explore
        </button>
      </>
    );
  }
  return (
    <CatalogReviews onExpired={onExpired} recordId={matches[0].id} recordName={matches[0].name} />
  );
}

export function PlaceDetail({
  onExpired,
  place,
  onExplore,
  onAdd,
  onDetails,
}: {
  onExpired?: () => void;
  place: DesignPlace;
  onDetails: (place: DesignPlace) => void;
  onExplore: (query?: string) => void;
  onAdd: (place: DesignPlace) => void;
}) {
  const showFeature = useFeatureNotice();
  return (
    <main className="planner-page place-detail-page">
      <div className="place-detail-toolbar">
        <button className="planner-back" onClick={() => onExplore()}>
          ← Back to Explore Map · Da Nang, Vietnam
        </button>
        <div>
          <button className="planner-secondary" onClick={() => showFeature('reports')}>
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
            <DestinationReviews
              onExpired={onExpired}
              key={place.id}
              catalog={place.catalog}
              onExplore={onExplore}
            />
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
