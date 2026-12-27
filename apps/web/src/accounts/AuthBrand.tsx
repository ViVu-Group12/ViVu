import photo from '../assets/auth-background.jpg';
import logo from '../assets/auth/logo-mark.svg';
import star from '../assets/auth/star.svg';
import check from '../assets/auth/highlight-check.svg';

export function AuthBrand({ signup }: { signup: boolean }) {
  return (
    <aside className="brand-panel" aria-label="ViVu travel inspiration">
      <img className="auth-photo" src={photo} alt="" />
      <div className="brand-scrim" />
      <div className="brand-content">
        <div className="brand-top">
          <a className="brand-wordmark" href="/" aria-label="ViVu home">
            <img src={logo} alt="" />
            <span>ViVu</span>
          </a>
          <a className="brand-back" href="/">
            ← Back to Home
          </a>
        </div>
        <div className="brand-story">
          <p className="brand-kicker">
            {signup ? 'START EXPLORING VIETNAM' : 'VIETNAM TRAVEL COMPANION'}
          </p>
          <h2>
            {signup ? 'Discover the world,' : 'Plan every journey,'}
            <span>{signup ? 'travel your way.' : 'all in one map.'}</span>
          </h2>
          <p className="brand-description">
            {signup
              ? 'Create your account to build visual map itineraries and collaborate seamlessly with friends.'
              : 'Pick up your shared itineraries, explore curated stops, and split group expenses effortlessly.'}
          </p>
          {signup && (
            <ul className="brand-highlights">
              {[
                'Map-first exploration with interactive Day 1–3 schedule slider',
                'Shared group trips with transparent VND expense splitting',
                'Personal Trip Assistant for curated Vietnamese destinations',
              ].map((text) => (
                <li key={text}>
                  <span>
                    <img src={check} alt="" />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          )}
        </div>
        {signup ? (
          <div className="brand-snapshot">
            <p className="snapshot-title">DISCOVERY &amp; MANUAL PLANNING</p>
            <p>
              Search with natural-language or manual filters, organize day-by-day itineraries, and
              split group expenses in VND.
            </p>
          </div>
        ) : (
          <div className="brand-snapshot">
            <div className="snapshot-top">
              <p className="snapshot-title">SAMPLE TRIP · DA NANG – HOI AN</p>
              <span>
                <img src={star} alt="" />
                4.8 community avg
              </span>
            </div>
            <blockquote>
              "Having our map pins, daily schedule slider and group VND expenses in one calm
              workspace made planning Da Nang effortless."
            </blockquote>
            <p>Minh Tran · 3-day trip with 4 friends</p>
          </div>
        )}
      </div>
    </aside>
  );
}
