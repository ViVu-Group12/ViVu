import ratingStar from '../assets/traveler/ce309.svg';
import { useState } from 'react';
import { designPlaces } from './destinations';
import type { DesignPlace } from './destinations';
import { useFeatureNotice } from './futureFeature';
import { useI18n } from '../i18n/useI18n';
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
  const { language, pick } = useI18n();
  return (
    <main className="traveler-home" lang={language}>
      <section className="traveler-hero">
        <h1>
          {pick('Discover the world,', 'Khám phá thế giới,')}
          <br />
          <em>{pick('your way.', 'theo cách của bạn.')}</em>
        </h1>
        <p>
          {pick(
            'Plan trips, explore destinations, and create unforgettable',
            'Lên lịch trình, khám phá điểm đến và lưu giữ những kỷ niệm',
          )}
          <br />
          {pick('memories with ViVu.', 'đáng nhớ cùng ViVu.')}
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
            aria-label={pick('Where do you want to go?', 'Bạn muốn đi đâu?')}
            placeholder={pick('Where do you want to go?', 'Bạn muốn đi đâu?')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <label>
            <img src={calendar} alt="" />
            <input
              aria-label={pick('Travel date', 'Ngày khởi hành')}
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <button className="planner-primary">{pick('Search', 'Tìm kiếm')}</button>
        </form>
        <div className="home-popular">
          <span>{pick('Popular searches', 'Tìm kiếm phổ biến')}</span>
          {['Ha Long Bay', 'Da Nang', 'Hoi An', 'Sapa'].map((name) => (
            <button key={name} onClick={() => onSearch(name)}>
              {name}
            </button>
          ))}
        </div>
      </section>
      <section className="home-featured">
        <div>
          <h2>{pick('Featured Destinations', 'Điểm đến nổi bật')}</h2>
          <button onClick={onDestinations}>{pick('Explore more →', 'Khám phá thêm →')}</button>
        </div>
        <div className="home-feature-grid">
          {[designPlaces[2], designPlaces[1], designPlaces[0]].map((place) => (
            <article className="home-feature-card" key={place.id}>
              <img src={place.photo} alt="" />
              <button
                aria-label={pick(`Save ${place.subtitle}`, `Lưu ${place.subtitle}`)}
                onClick={() => showFeature('saved')}
              >
                <img src={heart} alt="" />
              </button>
              <button className="home-feature-title" onClick={() => onDetails(place)}>
                {place.subtitle}
                <small>
                  <img src={ratingStar} alt="" /> {place.rating} ·{' '}
                  {pick('Design example', 'Mẫu tham khảo')}
                </small>
              </button>
            </article>
          ))}
          <article className="home-ai-card">
            <div>
              <img src={sparkle} alt="" />
              <h3>
                {pick('Let ViVu AI plan', 'Để ViVu AI gợi ý')}
                <br />
                {pick('your perfect trip!', 'chuyến đi hoàn hảo!')}
              </h3>
            </div>
            <p>
              {pick('Get personalized recommendations,', 'Nhận gợi ý cá nhân hóa,')}
              <br />
              {pick('itineraries and more.', 'lịch trình chi tiết và hơn thế nữa.')}
            </p>
            <img
              className="home-mascot"
              src={mascot}
              alt={pick('ViVu travel assistant', 'Trợ lý du lịch ViVu')}
            />
            <button className="planner-primary" onClick={() => onSearch('')}>
              {pick('Chat with AI →', 'Trò chuyện với AI →')}
            </button>
          </article>
        </div>
      </section>
    </main>
  );
}
