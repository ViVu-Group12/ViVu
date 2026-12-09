import { VietnamMapSlot as VietnamMap } from '../map/PersistentVietnamMap';
import { TripAssistant } from './TripAssistant';
import { TripMapHeader } from './TripMapHeader';
import type { SelectedPlace } from '../map/VietnamMap';
import ratingStar from '../assets/traveler/ce309.svg';
import { useMemo, useState } from 'react';
import { designPlaces } from './destinations';
import type { DesignPlace } from './destinations';
import { useFeatureNotice } from './futureFeature';
import searchIcon from '../assets/traveler/a585e.svg';
import { ExploreDiscoveryPanel } from '../explore/ExploreDiscoveryPanel';
import { DiscoveryReviewsSection } from '../sprint3/reviews/DiscoveryReviewsSection';
import { useI18n } from '../i18n/useI18n';
import { exploreTranslations, t } from '../i18n/sprint3Translations';
import {
  EMPTY_EXPLORE_FILTERS,
  EXPLORE_FIXTURE_RECORDS,
  filterDiscoveryRecords,
} from '../explore/discoveryData';
import type { ExploreFilterState } from '../explore/discoveryData';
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
  onAddPlace?: (place: SelectedPlace) => void;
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
}: Props) {
  const { language } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [filters, setFilters] = useState<ExploreFilterState>({
    ...EMPTY_EXPLORE_FILTERS,
    keyword: initialQuery,
  });

  const filteredRecords = useMemo(
    () => filterDiscoveryRecords(EXPLORE_FIXTURE_RECORDS, filters),
    [filters],
  );
  const discoveryPins = useMemo(
    () =>
      filteredRecords.map((item) => ({
        id: item.id,
        name: item.name,
        lat: item.lat,
        lng: item.lng,
      })),
    [filteredRecords],
  );

  const activeFilterCount =
    filters.kinds.length + filters.excludedAllergens.length + (filters.keyword.trim() ? 1 : 0);

  return (
    <main className="discovery-map" aria-label="Explore map">
      <VietnamMap
        initialQuery={initialQuery || tripDestination}
        resultCards
        showSearch={!expanded}
        hideSidebar={expanded}
        queryContext={queryContext}
        leftPadding={expanded ? 840 : 448}
        onSelectPlace={onSelectPlace}
        onAddPlace={onAddPlace}
        discoveryPins={expanded ? discoveryPins : undefined}
        selectedPinId={expanded ? selectedRecordId : null}
        onSelectPin={expanded ? (id) => setSelectedRecordId(id) : undefined}
        header={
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
        }
      />
      {expanded ? (
        <ExploreDiscoveryPanel
          header={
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
          }
          records={EXPLORE_FIXTURE_RECORDS}
          filters={filters}
          onFiltersChange={setFilters}
          expanded={expanded}
          onExpandedChange={setExpanded}
          selectedRecordId={selectedRecordId}
          onSelectRecord={setSelectedRecordId}
          useLiveApi
        />
      ) : (
        <button
          type="button"
          className="explore-expand-launcher"
          aria-label={t(language, exploreTranslations.expandPanelAria)}
          aria-expanded={false}
          onClick={() => setExpanded(true)}
        >
          <span>{t(language, exploreTranslations.expandFiltersButton)}</span>
          {activeFilterCount > 0 && (
            <span className="explore-expand-count">{activeFilterCount}</span>
          )}
        </button>
      )}
      <TripAssistant context={tripDays ? `${tripTitle} · ${tripDays} Days` : tripTitle} />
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
            <DiscoveryReviewsSection
              key={place.id}
              recordId={place.id}
              recordName={place.subtitle}
              useLiveApi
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
