import { VietnamMapSlot as VietnamMap } from '../map/PersistentVietnamMap';
import { TripAssistant } from './TripAssistant';
import { TripMapHeader } from './TripMapHeader';
import type { SelectedPlace } from '../map/VietnamMap';
import ratingStar from '../assets/traveler/ce309.svg';
import collapseArrow from '../assets/itinerary/IconCollapseArrow.svg';
import { useEffect, useRef, useState } from 'react';
import { ExploreDiscoveryPanel } from '../explore/ExploreDiscoveryPanel';
import type { CatalogPlace } from '../explore/ExploreDiscoveryPanel';
import type { DemoPlace } from '../explore/demoPlaces';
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
  const [mode, setMode] = useState<'collapsed' | 'search' | 'catalog'>('collapsed');
  const expanded = mode === 'catalog';
  const [goongDetails, setGoongDetails] = useState<SelectedPlace | DemoPlace | null>(null);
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
  return (
    <main className="discovery-map" aria-label="Explore map">
      <VietnamMap
        initialQuery={initialQuery || tripDestination}
        resultCards
        queryContext={queryContext}
        leftPadding={expanded ? 840 : mode === 'search' ? 448 : 0}
        showSearch={mode === 'search'}
        hideSidebar={mode !== 'search'}
        onPlaceDetails={setGoongDetails}
        onDemoDetails={setGoongDetails}
        discoveryPins={expanded ? places : undefined}
        selectedPinId={expanded ? selectedId : null}
        onSelectPin={setSelectedId}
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
          onSelect={setSelectedId}
          onPlaces={setPlaces}
          onClose={() => setMode('search')}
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
          if (nextMode === 'catalog') setCatalogOpened(true);
          setMode(nextMode);
        }}
      >
        <img src={collapseArrow} alt="" />
      </button>
      {mode === 'search' && goongDetails && (
        <PlaceSearchDetails
          place={goongDetails}
          onClose={() => setGoongDetails(null)}
          onAddPlace={onAddPlace}
        />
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
            <div className="planner-card-heading">
              <h2>Traveler Reviews</h2>
              <button className="planner-primary" onClick={() => showFeature('reviews')}>
                + Write a Review
              </button>
            </div>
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

function PlaceSearchDetails({
  place,
  onClose,
  onAddPlace,
}: {
  place: SelectedPlace | DemoPlace;
  onClose: () => void;
  onAddPlace?: (place: SelectedPlace) => void;
}) {
  const livePlace = 'source' in place ? place : null;
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="goong-place-detail-dialog"
      aria-labelledby="goong-detail-title"
      onCancel={onClose}
    >
      <h2 id="goong-detail-title">{place.name}</h2>
      <p>{place.address}</p>
      {livePlace ? (
        <>
          <p>{livePlace.category} · Goong</p>
          <p>Prices, ratings and update times unavailable.</p>
          <p>
            <a
              href={`https://maps.goong.io/?pid=${encodeURIComponent(livePlace.id)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open in Goong Maps
            </a>
          </p>
        </>
      ) : (
        'description' in place && (
          <>
            <p>Demo place</p>
            <p>{place.description}</p>
            <p>{place.indicativePrice}</p>
          </>
        )
      )}
      <div className="goong-place-actions">
        <button className="planner-outline" type="button" onClick={onClose}>
          Close
        </button>
        {onAddPlace && livePlace && (
          <button
            className="planner-primary"
            type="button"
            onClick={() => {
              onClose();
              onAddPlace(livePlace);
            }}
          >
            Add to Trip
          </button>
        )}
      </div>
    </dialog>
  );
}
