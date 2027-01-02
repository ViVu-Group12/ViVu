import { useCallback, useEffect, useState } from 'react';
import ratingStar from '../assets/traveler/ce309.svg';
import mascot from '../assets/traveler/c295f.svg';
import sparkle from '../assets/traveler/47da7.svg';
import searchIcon from '../assets/traveler/ef630.svg';
import calendar from '../assets/traveler/4ec7e.svg';
import heart from '../assets/traveler/9e03e.svg';
import { useFeatureNotice } from './futureFeature';
import {
  catalogKindLabel,
  catalogPhoto,
  fetchCatalogRecords,
  fetchReviewSummariesMap,
  formatCatalogRating,
} from './catalogDiscovery';
import type { CatalogRecord } from './catalogDiscovery';
import type { PublicReviewPage } from '../sprint3/types';

export function TravelerHome({
  onSearch,
  onDetails,
  onDestinations,
  onExpired,
}: {
  onSearch: (query: string) => void;
  onDetails: (place: CatalogRecord) => void;
  onDestinations: () => void;
  onExpired?: () => void;
}) {
  const [query, setQuery] = useState(''),
    [date, setDate] = useState('');
  const [featured, setFeatured] = useState<CatalogRecord[]>([]);
  const [reviews, setReviews] = useState<Record<string, PublicReviewPage>>({});
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retryCount, setRetryCount] = useState(0);
  const showFeature = useFeatureNotice();

  const reload = useCallback(() => {
    setRetryCount((count) => count + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    void fetchCatalogRecords({ page: 1, pageSize: 3 }, controller.signal, onExpired)
      .then(async (page) => {
        if (controller.signal.aborted) return;
        setFeatured(page.items.slice(0, 3));
        setStatus('ready');
        const map = await fetchReviewSummariesMap(page.items.slice(0, 3), controller.signal);
        if (!controller.signal.aborted) setReviews(map);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setFeatured([]);
          setStatus('error');
        }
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
        <div className="home-feature-grid">
          {status === 'loading' ? (
            [0, 1, 2].map((index) => (
              <div
                key={index}
                className="home-feature-card home-feature-card--loading"
                role="status"
                aria-label="Loading featured destinations"
              />
            ))
          ) : status === 'error' ? (
            <div className="home-feature-empty" role="alert">
              <p>Could not load featured destinations.</p>
              <button type="button" className="planner-secondary" onClick={reload}>
                Try again
              </button>
            </div>
          ) : featured.length === 0 ? (
            <div className="home-feature-empty">
              <p>No featured destinations available yet.</p>
              <button type="button" className="planner-secondary" onClick={onDestinations}>
                Browse destinations
              </button>
            </div>
          ) : (
            featured.map((place, index) => {
              const summary = reviews[place.id];
              const ratingText = formatCatalogRating(
                summary?.averageRating ?? place.rating,
                summary?.count,
              );
              return (
                <article className="home-feature-card" key={place.id}>
                  <img src={catalogPhoto(place, index)} alt="" />
                  <button aria-label={`Save ${place.name}`} onClick={() => showFeature('saved')}>
                    <img src={heart} alt="" />
                  </button>
                  <button className="home-feature-title" onClick={() => onDetails(place)}>
                    {place.name}
                    <small>
                      <img src={ratingStar} alt="" />{' '}
                      {ratingText
                        ? `${ratingText} · ${place.region}`
                        : `${place.region} · ${catalogKindLabel(place.kind)}`}
                    </small>
                  </button>
                </article>
              );
            })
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
