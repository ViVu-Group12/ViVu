import { VietnamMapSlot as VietnamMap } from '../map/PersistentVietnamMap';
import { useI18n } from '../i18n/useI18n';
import { TripAssistant } from './TripAssistant';
import { Discovery as NaturalDiscovery } from '../discovery/Discovery';
import { TripMapHeader } from './TripMapHeader';
import type { SelectedPlace } from '../map/VietnamMap';
import ratingStar from '../assets/traveler/ce309.svg';
import collapseArrow from '../assets/itinerary/IconCollapseArrow.svg';
import { useEffect, useState } from 'react';
import { ExploreDiscoveryPanel } from '../explore/ExploreDiscoveryPanel';
import type { CatalogPlace } from '../explore/catalogPlace';
import type { DemoPlace } from '../explore/demoPlaces';
import { emptySharedFilters } from '../explore/sharedDiscoveryState';
import { useDiscoverySession } from '../explore/useDiscoverySession';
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
  const { language, pick } = useI18n();
  const [query, setQuery] = useState(initialQuery),
    [region, setRegion] = useState('All Regions');
  const regionLabels: Record<string, string> = {
    'All Regions': pick('All Regions', 'Tất cả khu vực'),
    'Central Coast': pick('Central Coast', 'Duyên hải miền Trung'),
    'Northern Bay': pick('Northern Bay', 'Vịnh Bắc Bộ'),
    'Heritage Towns': pick('Heritage Towns', 'Phố cổ di sản'),
    Highlands: pick('Highlands', 'Tây Nguyên & Vùng cao'),
  };
  const list = designPlaces.filter(
    (p) =>
      (region === 'All Regions' || p.region === region) &&
      `${p.title} ${p.category} ${p.region}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <main className="planner-page destinations-page" lang={language}>
      <div className="planner-page-heading">
        <div>
          <h1>{pick('Curated Vietnam Destinations', 'Điểm đến chọn lọc tại Việt Nam')}</h1>
          <p>
            {pick(
              'Explore handpicked regions, landmarks and local hidden gems ready for your map.',
              'Khám phá các vùng miền, danh thắng và điểm đến đặc sắc sẵn sàng cho bản đồ của bạn.',
            )}
          </p>
        </div>
        <label className="destination-search">
          <img src={searchIcon} alt="" />
          <input
            type="search"
            aria-label={pick('Search destinations', 'Tìm kiếm điểm đến')}
            placeholder={pick(
              'Search cities, beaches, heritage…',
              'Tìm thành phố, bãi biển, di sản…',
            )}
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
              {regionLabels[name] ?? name}
            </button>
          ),
        )}
        <span>
          {pick(
            `Showing ${list.length} curated destinations`,
            `Hiển thị ${list.length} điểm đến chọn lọc`,
          )}
        </span>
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
                  {pick('Details', 'Chi tiết')}
                </button>
                <button className="planner-primary" onClick={onExplore}>
                  {pick('Explore Map', 'Khám phá bản đồ')}
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
      {!list.length && (
        <div className="planner-empty">
          <h2>{pick('No destinations match', 'Không tìm thấy điểm đến phù hợp')}</h2>
          <button
            className="planner-outline"
            onClick={() => {
              setQuery('');
              setRegion('All Regions');
            }}
          >
            {pick('Clear filters', 'Xóa bộ lọc')}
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
  hideAssistant = false,
  discoverySession,
}: Props & {
  onExpired?: () => void;
  discoveryAnchor?: string;
  onUseDiscoveryArea?: (area: string) => void;
  hideAssistant?: boolean;
  discoverySession?: ReturnType<typeof useDiscoverySession>;
}) {
  const [mode, setMode] = useState<'collapsed' | 'search' | 'catalog'>(
    openCatalog ? 'catalog' : 'collapsed',
  );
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
  const [catalogOpened, setCatalogOpened] = useState(openCatalog);
  const [places, setPlaces] = useState<CatalogPlace[]>([]);
  const localSession = useDiscoverySession(
    queryContext ?? 'explore',
    initialQuery || (tripDestination === 'Vietnam' ? '' : tripDestination),
  );
  const session = discoverySession ?? localSession;
  const { sharedFilters, activeSource } = session.panel;
  const nextMode = expanded
    ? 'collapsed'
    : mode === 'collapsed' && activeSource !== 'ai'
      ? 'search'
      : 'catalog';
  useEffect(() => {
    if (!session.openList) return;
    setMapped(undefined);
    setExternalPin(undefined);
    setGoongDetails(null);
    setFromSearch(false);
    setCatalogOpened(true);
    setMode('catalog');
    setSelectedId(null);
  }, [session.openList]);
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
        onClearFilters={() => session.panel.onSharedFiltersChange(emptySharedFilters())}
        onCenterChange={setCenter}
        onExploreQuery={(q, kind) => {
          const previous = sharedFilters;
          session.panel.onSharedFiltersChange({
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
          });
        }}
        onCatalogDetails={(place, goongId) => {
          openSearchDetails(place);
          setMapped({ place, goongId });
        }}
        onPlaceDetails={openSearchDetails}
        onDemoDetails={openSearchDetails}
        onAddCatalogPlace={onAddPlace}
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
          onExpired={onExpired}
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
          {...session.panel}
          searchRevision={session.openList}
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
            onExpired={onExpired}
            {...session.assistant}
          />
        </TripAssistant>
      )}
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
