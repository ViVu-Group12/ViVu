import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Itinerary } from '../../src/itinerary/Itinerary';
import { VietnamMap } from '../../src/map/VietnamMap';
import { TripMapHeader } from '../../src/trips/TripMapHeader';
import type { SelectedPlace } from '../../src/map/goong';
import '../../src/styles.css';
import '../../src/trips/trips.css';
import '../../src/trips/navigation.css';
import '../../src/trips/explore-figma.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import './review.css';

export function MapReview() {
  const [selected, setSelected] = useState<SelectedPlace | null>(null);
  const [draft, setDraft] = useState<SelectedPlace | null>(null);
  if (location.search === '?routes')
    return (
      <div className="trip-shell">
        <Itinerary tripId="fixture" onBack={() => {}} onExpired={() => {}} />
      </div>
    );
  return (
    <div className="trip-shell map-review">
      <header className="review-notice">
        <strong>Local map search review</strong>
        <span>Synthetic fixtures · No .env, API key, database, or external Goong requests.</span>
        <small>
          Try “cafe”, “park”, “hotel”, “no-match”, or “error”. Category filtering is reserved for a
          separate issue.
        </small>
      </header>
      <main className="discovery-map" aria-label="Local map search review">
        <VietnamMap
          resultCards
          initialQuery="Hanoi"
          leftPadding={448}
          onSelectPlace={setSelected}
          onAddPlace={setDraft}
          header={
            <TripMapHeader
              disabled
              summary={{
                title: 'Hanoi review fixtures',
                destination: 'Hanoi',
                dayCount: 1,
                timezone: 'Asia/Ho_Chi_Minh',
              }}
              activeView="recommended"
            />
          }
        />
        <aside className="review-selection" aria-label="Review selection">
          <strong>Selected place</strong>
          <p>{selected?.name ?? 'Choose a result or map marker.'}</p>
          <small>
            These places and the background map are synthetic review data. This mode tests the
            search UI; it does not validate live Goong data or database persistence.
          </small>
        </aside>
        {draft && (
          <section
            className="review-draft"
            role="dialog"
            aria-label="Demo activity draft"
            aria-modal="false"
          >
            <h2>Demo activity draft</h2>
            <p>{draft.name}</p>
            <p>No activity has been saved or sent to a server.</p>
            <button onClick={() => setDraft(null)}>Close draft</button>
          </section>
        )}
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<MapReview />);
