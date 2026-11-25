import ratingStar from '../assets/traveler/ce309.svg';
import { useState } from 'react';
import { designPlaces } from './destinations';
import type { DesignPlace } from './destinations';
import { useFeatureNotice } from './futureFeature';
import water from '../assets/itinerary/MapWaterRivers.svg';
import parks from '../assets/itinerary/MapParksGreenZones.svg';
import blocks from '../assets/itinerary/MapUrbanBlocksMinorRoads.svg';
import roads from '../assets/itinerary/MapMajorRoadsBridges.svg';
import route from '../assets/traveler/8e9c5.svg';
import pin from '../assets/traveler/e326f.svg';
import landmark from '../assets/traveler/ebd22.svg';
import mountain from '../assets/traveler/c8872.svg';
import nature from '../assets/traveler/cf6d5.svg';
import searchIcon from '../assets/traveler/a585e.svg';
type Props = {
  onDetails: (place: DesignPlace) => void;
  onExplore: () => void;
  onItinerary: () => void;
  onAdd: (place: DesignPlace) => void;
  tripTitle?: string;
  tripDestination?: string;
  tripDays?: number;
  initialQuery?: string;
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
  onDetails,
  onItinerary,
  onAdd,
  tripTitle = 'Da Nang – Hoi An',
  tripDestination = 'Central Vietnam',
  tripDays = 3,
  initialQuery = '',
}: Props) {
  const showFeature = useFeatureNotice();
  const [query, setQuery] = useState(initialQuery),
    [selected, setSelected] = useState(designPlaces[0]),
    [zoom, setZoom] = useState(1),
    [collapsed, setCollapsed] = useState(false),
    [assistant, setAssistant] = useState(true);
  const list = designPlaces.filter((p) =>
    `${p.title} ${p.category}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <main className="discovery-map" aria-label="Explore map">
      <div className="discovery-map-art" style={{ transform: `scale(${zoom})` }}>
        {[water, parks, blocks, roads, route].map((src) => (
          <img key={src} src={src} alt="" />
        ))}
      </div>
      <section className={`discovery-sidebar ${collapsed ? 'is-collapsed' : ''}`}>
        <small>
          {tripDays}-DAY TRIP · {tripDestination.toUpperCase()}
        </small>
        <h1>{tripTitle}</h1>
        <div className="planner-import-tabs" role="tablist" aria-label="Explore views">
          <button role="tab" aria-selected>
            Recommended
          </button>
          <button role="tab" aria-selected={false} onClick={onItinerary}>
            Itinerary
          </button>
          <button role="tab" aria-selected={false} onClick={() => showFeature('saved')}>
            Saved
          </button>
        </div>
        <input
          type="search"
          aria-label="Search places"
          placeholder="Search places, landmarks, beaches…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="discovery-manual">
          <span>Find places for your trip</span>
          <button onClick={() => showFeature('assistant')}>Manual filters</button>
        </div>
        {list.slice(0, 3).map((place, i) => (
          <article
            key={place.id}
            className={`discovery-place ${selected.id === place.id ? 'selected' : ''}`}
          >
            <div className="discovery-place-glyph">
              <button aria-label={`Save ${place.title}`} onClick={() => showFeature('saved')}>
                ♡
              </button>
              <img src={[landmark, mountain, nature][i % 3]} alt="" />
              <span>Photo</span>
            </div>
            <div>
              <button
                className="discovery-place-name"
                onClick={() => {
                  setSelected(place);
                }}
              >
                {place.subtitle}
              </button>
              <span className="destination-rating">
                <img src={ratingStar} alt="" /> {place.rating}
              </span>
              <p>{place.description}</p>
              <div>
                <small>{place.category}</small>
                <button className="planner-outline" onClick={() => onAdd(place)}>
                  Add to Trip
                </button>
              </div>
            </div>
          </article>
        ))}
        {!list.length && <p>No example places match. Try a place name.</p>}
        <DesignPreview />
      </section>
      <button
        className="discovery-collapse"
        aria-label={collapsed ? 'Expand places' : 'Collapse places'}
        onClick={() => setCollapsed(!collapsed)}
      >
        {collapsed ? '›' : '‹'}
      </button>
      <div className="discovery-map-tools">
        <button aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(1.6, z + 0.1))}>
          +
        </button>
        <button aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.8, z - 0.1))}>
          −
        </button>
        <button aria-label="Reset map view" onClick={() => setZoom(1)}>
          ⌖
        </button>
      </div>
      <div className="discovery-map-preview">
        <div>
          <img src={landmark} alt="" />
          <div>
            <strong>{selected.subtitle}</strong>
            <small>
              <img src={ratingStar} alt="" /> {selected.rating} · {selected.category}
            </small>
            <small>Da Nang, Vietnam</small>
          </div>
        </div>
        <div>
          <button className="planner-primary" onClick={() => onAdd(selected)}>
            + Add to Trip
          </button>
          <button className="planner-secondary" onClick={() => onDetails(selected)}>
            Details
          </button>
        </div>
      </div>
      <img className="discovery-selected-pin" src={pin} alt="Selected place on illustrative map" />
      {assistant ? (
        <aside className="discovery-assistant">
          <div>
            <strong>Trip Assistant</strong>
            <button aria-label="Minimize Trip Assistant" onClick={() => setAssistant(false)}>
              −
            </button>
            <button aria-label="Close Trip Assistant" onClick={() => setAssistant(false)}>
              ×
            </button>
          </div>
          <p>Welcome back! Want a scenic evening spot to round out your trip?</p>
          <div className="assistant-recommendation">
            <strong>Hoi An Ancient Town</strong>
            <p>Lantern-lit riverside lanes.</p>
            <button className="planner-primary" onClick={() => onAdd(designPlaces[1])}>
              Add to Trip
            </button>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              showFeature('assistant');
            }}
          >
            <input
              aria-label="Message Trip Assistant"
              placeholder="Ask about places, timing, routes…"
            />
            <button className="planner-primary" aria-label="Send message">
              →
            </button>
          </form>
          <small>Design example · AI assistance is being worked on.</small>
        </aside>
      ) : (
        <button className="assistant-launcher planner-primary" onClick={() => setAssistant(true)}>
          Trip Assistant · Ask about your trip
        </button>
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
