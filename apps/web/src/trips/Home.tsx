import ratingStar from '../assets/traveler/ce309.svg';
import { useState } from 'react';
import { designPlaces } from './destinations';
import type { DesignPlace } from './destinations';
import { useFeatureNotice } from './futureFeature';
import mascot from '../assets/traveler/c295f.svg';
import sparkle from '../assets/traveler/47da7.svg';
import searchIcon from '../assets/traveler/ef630.svg';
import calendar from '../assets/traveler/4ec7e.svg';
import heart from '../assets/traveler/9e03e.svg';
export function TravelerHome({
  onSearch,
  onDetails,
  onDestinations,
}: {
  onSearch: (query: string) => void;
  onDetails: (place: DesignPlace) => void;
  onDestinations: () => void;
}) {
  const [query, setQuery] = useState(''),
    [date, setDate] = useState('');
  const showFeature = useFeatureNotice();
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
          {[designPlaces[2], designPlaces[1], designPlaces[0]].map((place) => (
            <article className="home-feature-card" key={place.id}>
              <img src={place.photo} alt="" />
              <button aria-label={`Save ${place.subtitle}`} onClick={() => showFeature('saved')}>
                <img src={heart} alt="" />
              </button>
              <button className="home-feature-title" onClick={() => onDetails(place)}>
                {place.subtitle}
                <small>
                  <img src={ratingStar} alt="" /> {place.rating} · Design example
                </small>
              </button>
            </article>
          ))}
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
