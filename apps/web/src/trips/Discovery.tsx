import { VietnamMapSlot as VietnamMap } from '../map/PersistentVietnamMap';
import { TripAssistant } from './TripAssistant';
import { Discovery as NaturalDiscovery } from '../discovery/Discovery';
import { TripMapHeader } from './TripMapHeader';
import type { SelectedPlace } from '../map/VietnamMap';
import ratingStar from '../assets/traveler/ce309.svg';
import collapseArrow from '../assets/itinerary/IconCollapseArrow.svg';
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { ExploreDiscoveryPanel } from '../explore/ExploreDiscoveryPanel';
import type { CatalogPlace } from '../explore/ExploreDiscoveryPanel';
import type { DemoPlace } from '../explore/demoPlaces';
import {
  emptySharedFilters,
  fromNaturalFilters,
  toNaturalFilters,
  type SharedDiscoveryFilters,
} from '../explore/sharedDiscoveryState';
import type { SearchItem, SearchResult } from '../../../api/src/discovery/types';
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
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  hideAssistant = false,
  sharedFilters: controlledSharedFilters,
  onSharedFiltersChange,
  activeSource: controlledActiveSource,
  aiResult: controlledAiResult,
  aiFailedMessage: controlledAiFailedMessage,
  stateRevisionRef: controlledStateRevisionRef,
  onBumpRevision,
  selectedAssistantPlace,
}: Props & {
  discoveryAnchor?: string;
  onUseDiscoveryArea?: (area: string) => void;
  hideAssistant?: boolean;
  sharedFilters?: SharedDiscoveryFilters;
  onSharedFiltersChange?: (next: SharedDiscoveryFilters) => void;
  activeSource?: 'catalog' | 'ai';
  aiResult?: SearchResult | null;
  aiFailedMessage?: string;
  stateRevisionRef?: MutableRefObject<number>;
  onBumpRevision?: () => number;
  selectedAssistantPlace?: { seq: number; place: SearchItem } | null;
}) {
  const [mode, setMode] = useState<'collapsed' | 'search' | 'catalog'>('collapsed');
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
  const [catalogOpened, setCatalogOpened] = useState(false);
  const [places, setPlaces] = useState<CatalogPlace[]>([]);
  const [localSharedFilters, setLocalSharedFilters] = useState<SharedDiscoveryFilters>(() => ({
    ...emptySharedFilters(),
    q: initialQuery,
  }));
  const [localActiveSource, setLocalActiveSource] = useState<'catalog' | 'ai'>('catalog');
  const [localAiResult, setLocalAiResult] = useState<SearchResult | null>(null);
  const [localAiFailedMessage, setLocalAiFailedMessage] = useState('');
  const localStateRevisionRef = useRef(0);
  const sharedFilters = controlledSharedFilters ?? localSharedFilters;
  const activeSource = controlledActiveSource ?? localActiveSource;
  const aiResult = controlledAiResult !== undefined ? controlledAiResult : localAiResult;
  const aiFailedMessage = controlledAiFailedMessage ?? localAiFailedMessage;
  const stateRevisionRef = controlledStateRevisionRef ?? localStateRevisionRef;
  const bumpRevision = useCallback(() => {
    if (onBumpRevision) return onBumpRevision();
    localStateRevisionRef.current += 1;
    return localStateRevisionRef.current;
  }, [onBumpRevision]);
  const focusAssistantPlace = useCallback((place: SearchItem) => {
    setGoongDetails(null);
    setFromSearch(false);
    setCatalogOpened(true);
    setMode('catalog');
    setSelectedId(UUID_RE.test(place.id) ? place.id : null);
  }, []);
  const lastAssistantSeqRef = useRef<number | null>(null);
  useEffect(() => {
    if (!selectedAssistantPlace || selectedAssistantPlace.seq === lastAssistantSeqRef.current)
      return;
    lastAssistantSeqRef.current = selectedAssistantPlace.seq;
    focusAssistantPlace(selectedAssistantPlace.place);
  }, [selectedAssistantPlace, focusAssistantPlace]);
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
            if (onSharedFiltersChange) {
              onSharedFiltersChange(next);
            } else {
              bumpRevision();
              setLocalSharedFilters(next);
              setLocalAiFailedMessage('');
              setLocalActiveSource('catalog');
            }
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
      {!hideAssistant && (
        <TripAssistant
          initiallyOpen={false}
          context={tripDays ? `${tripTitle} · ${tripDays} Days` : tripTitle}
        >
          <NaturalDiscovery
            key={discoveryAnchor}
            compactFilters
            anchor={discoveryAnchor}
            initialQuestion={initialQuery}
            onUseArea={(area) => onUseDiscoveryArea?.(area)}
            sharedFilters={naturalFilters}
            onSharedFiltersChange={(next, options) => {
              setLocalSharedFilters(fromNaturalFilters(next));
              if (!options?.fromAi) {
                setLocalAiFailedMessage('');
              }
            }}
            onAiResult={(result, meta) => {
              setLocalSharedFilters(fromNaturalFilters(meta.filters));
              if (meta.failed) {
                setLocalAiFailedMessage(meta.errorMessage || 'Discovery request failed.');
                setLocalAiResult(result);
                setLocalActiveSource('ai');
              } else if (result) {
                setLocalAiFailedMessage('');
                setLocalAiResult(result);
                setLocalActiveSource('ai');
              } else {
                setLocalAiFailedMessage('');
                setLocalAiResult(null);
                setLocalActiveSource('catalog');
              }
            }}
            stateRevisionRef={stateRevisionRef}
            onBumpRevision={bumpRevision}
            placeActionLabel="View in Recommended"
            onSelectPlace={focusAssistantPlace}
          />
        </TripAssistant>
      )}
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
