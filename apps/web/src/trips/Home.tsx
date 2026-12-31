import { useEffect, useState } from 'react';
import { api, ApiFailure } from '../api';
import type { CatalogPlace } from '../explore/ExploreDiscoveryPanel';
import ratingStar from '../assets/traveler/ce309.svg';
import { catalogPlacePhoto, catalogRatingLabel } from './destinations';
import { useFeatureNotice } from './futureFeature';
import mascot from '../assets/traveler/c295f.svg';
import sparkle from '../assets/traveler/47da7.svg';
import searchIcon from '../assets/traveler/ef630.svg';
import calendar from '../assets/traveler/4ec7e.svg';
import heart from '../assets/traveler/9e03e.svg';

function isCatalogPlace(value: unknown): value is CatalogPlace {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    typeof (value as CatalogPlace).id === 'string' &&
    typeof (value as CatalogPlace).name === 'string' &&
    typeof (value as CatalogPlace).region === 'string'
  );
}

export function TravelerHome({
  onSearch,
  onDetails,
  onDestinations,
  onExpired,
}: {
  onSearch: (query: string) => void;
  onDetails: (place: CatalogPlace) => void;
  onDestinations: () => void;
  onExpired?: () => void;
}) {
  const [query, setQuery] = useState(''),
    [date, setDate] = useState('');
  const [featured, setFeatured] = useState<CatalogPlace[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retryCount, setRetryCount] = useState(0);
  const showFeature = useFeatureNotice();

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    void api<{ items?: unknown[] }>('/v1/discovery/records?page=1&pageSize=3', {
      signal: controller.signal,
    })
      .then((data) => {
        if (controller.signal.aborted) return;
        const items = Array.isArray(data?.items) ? data.items.filter(isCatalogPlace) : [];
        setFeatured(items.slice(0, 3));
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiFailure && error.status === 401) {
          onExpired?.();
          return;
        }
        setStatus('error');
      });
    return () => controller.abort();
  }, [onExpired, retryCount]);

  return (
    <main className="traveler-home">
      <section className="traveler-hero">
        <h1>
          Discover the world,
          <br />
          <em>your way.</em>
        </h1>
        <p>
          Plan trips, explore destinations, and create unforgettable
          <br />
          memories with ViVu.
        </p>
        <form
          className="home-search"
          onSubmit={(e) => {
            e.preventDefault();
            onSearch(query);
          }}
        >
          <img src={searchIcon} alt="" />
          <input
            aria-label="Where do you want to go?"
            placeholder="Where do you want to go?"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <label>
            <img src={calendar} alt="" />
            <input
              aria-label="Travel date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <button className="planner-primary">Search</button>
        </form>
        <div className="home-popular">
          <span>Popular searches</span>
          {['Ha Long Bay', 'Da Nang', 'Hoi An', 'Sapa'].map((name) => (
            <button key={name} onClick={() => onSearch(name)}>
              {name}
            </button>
          ))}
        </div>
      </section>
      <section className="home-featured">
        <div>
          <h2>Featured Destinations</h2>
          <button onClick={onDestinations}>Explore more →</button>
        </div>
        {status === 'loading' && (
          <p className="home-featured-state" role="status">
            Loading featured destinations…
          </p>
        )}
        {status === 'error' && (
          <div className="planner-error" role="alert">
            Could not load featured destinations.
            <button
              type="button"
              className="planner-secondary"
              onClick={() => setRetryCount((n) => n + 1)}
            >
              Try again
            </button>
          </div>
        )}
        <div className="home-feature-grid">
          {status === 'ready' && featured.length === 0 ? (
            <div className="planner-empty home-featured-empty">
              <h3>No featured destinations yet</h3>
              <p>Open Destinations or Explore to search places across Vietnam.</p>
            </div>
          ) : (
            featured.map((place, index) => (
              <article className="home-feature-card" key={place.id}>
                <img src={catalogPlacePhoto(place, index)} alt="" />
                <button aria-label={`Save ${place.name}`} onClick={() => showFeature('saved')}>
                  <img src={heart} alt="" />
                </button>
                <button className="home-feature-title" onClick={() => onDetails(place)}>
                  {place.name}
                  <small>
                    <img src={ratingStar} alt="" /> {catalogRatingLabel(place.rating)} ·{' '}
                    {place.region}
                  </small>
                </button>
              </article>
            ))
          )}
          <article className="home-ai-card">
            <div>
              <img src={sparkle} alt="" />
              <h3>
                Let ViVu AI plan
                <br />
                your perfect trip!
              </h3>
            </div>
            <p>
              Get personalized recommendations,
              <br />
              itineraries and more.
            </p>
            <img className="home-mascot" src={mascot} alt="ViVu travel assistant" />
            <button className="planner-primary" onClick={() => onSearch('')}>
              Chat with AI →
            </button>
          </article>
        </div>
      </section>
    </main>
  );
}
