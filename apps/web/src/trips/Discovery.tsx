import { VietnamMapSlot as VietnamMap } from '../map/PersistentVietnamMap';
import { TripAssistant } from './TripAssistant';
import { TripMapHeader } from './TripMapHeader';
import type { SelectedPlace } from '../map/VietnamMap';
import ratingStar from '../assets/traveler/ce309.svg';
import { useCallback, useEffect, useState } from 'react';
import { designPlaces } from './destinations';
import type { DesignPlace } from './destinations';
import { useFeatureNotice } from './futureFeature';
import searchIcon from '../assets/traveler/a585e.svg';
import { fetchPlaceReviews } from '../reviews/api';
import type { PublicReviewPage, SubmitReviewResponse } from '../reviews/api';
import { ReviewModal } from '../reviews/ReviewModal';
import type { ReviewModalTab } from '../reviews/ReviewModal';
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
  return (
    <main className="discovery-map" aria-label="Explore map">
      <VietnamMap
        initialQuery={initialQuery || tripDestination}
        resultCards
        queryContext={queryContext}
        leftPadding={448}
        onSelectPlace={onSelectPlace}
        onAddPlace={onAddPlace}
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
      <TripAssistant context={tripDays ? `${tripTitle} · ${tripDays} Days` : tripTitle} />
    </main>
  );
}
function formatReviewDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function renderStars(rating: number): string {
  const clamped = Math.max(1, Math.min(5, Math.round(rating)));
  return `${'★'.repeat(clamped)}${'☆'.repeat(5 - clamped)}`;
}

export function PlaceDetail({
  place,
  onExplore,
  onAdd,
  onDetails,
  onExpired,
}: {
  place: DesignPlace;
  onDetails: (place: DesignPlace) => void;
  onExplore: () => void;
  onAdd: (place: DesignPlace) => void;
  onExpired?: () => void;
}) {
  const showFeature = useFeatureNotice();
  const [reviewData, setReviewData] = useState<PublicReviewPage>({
    reviews: [],
    count: 0,
    averageRating: null,
  });
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [reviewError, setReviewError] = useState('');
  const [modalTab, setModalTab] = useState<ReviewModalTab | null>(null);
  const [submissionNotice, setSubmissionNotice] = useState('');
  const [activePhotoUrl, setActivePhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!activePhotoUrl) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setActivePhotoUrl(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [activePhotoUrl]);

  const loadReviews = useCallback(async (recordId: string) => {
    setLoadingReviews(true);
    setReviewError('');
    try {
      const data = await fetchPlaceReviews(recordId);
      setReviewData(data);
    } catch (error) {
      setReviewData({ reviews: [], count: 0, averageRating: null });
      setReviewError(
        error instanceof Error ? error.message : 'Unable to load public reviews right now.',
      );
    } finally {
      setLoadingReviews(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    setSubmissionNotice('');
    setModalTab(null);
    setActivePhotoUrl(null);
    setLoadingReviews(true);
    setReviewError('');
    fetchPlaceReviews(place.id)
      .then((data) => {
        if (!active) return;
        setReviewData(data);
      })
      .catch((error) => {
        if (!active) return;
        setReviewData({ reviews: [], count: 0, averageRating: null });
        setReviewError(
          error instanceof Error ? error.message : 'Unable to load public reviews right now.',
        );
      })
      .finally(() => {
        if (active) setLoadingReviews(false);
      });
    return () => {
      active = false;
    };
  }, [place.id]);

  const handleReviewSubmitted = (result: SubmitReviewResponse, hadPhoto: boolean) => {
    setModalTab(null);
    const stateLabel = result.publicationState ?? 'PUBLISHED';
    setSubmissionNotice(
      hadPhoto
        ? `Review submitted (${result.submissionStatus}). Publication state: ${stateLabel}. Attached photo is visible on your review and does not grant a verified badge.`
        : `Review submitted (${result.submissionStatus}). Publication state: ${stateLabel}.`,
    );
    void loadReviews(place.id);
  };

  const ratingBannerText = loadingReviews
    ? 'Loading ratings…'
    : reviewError
      ? 'Ratings unavailable'
      : reviewData.count > 0 && reviewData.averageRating !== null
        ? `${reviewData.averageRating.toFixed(1)} · ${reviewData.count} ${reviewData.count === 1 ? 'review' : 'reviews'}`
        : 'No reviews yet';

  return (
    <main className="planner-page place-detail-page">
      <div className="place-detail-toolbar">
        <button className="planner-back" onClick={onExplore}>
          ← Back to Explore Map · Da Nang, Vietnam
        </button>
        <div>
          <button className="planner-secondary" onClick={() => setModalTab('report')}>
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
              <img src={ratingStar} alt="" /> {ratingBannerText}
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
          <section className="planner-surface" aria-label="Traveler Reviews">
            <div className="planner-card-heading">
              <h2>Traveler Reviews</h2>
              <button className="planner-primary" onClick={() => setModalTab('review')}>
                + Write a Review
              </button>
            </div>
            <div className="place-reviews-summary">
              {loadingReviews ? (
                <span>Loading public reviews…</span>
              ) : reviewData.count > 0 && reviewData.averageRating !== null ? (
                <>
                  <strong>★ {reviewData.averageRating.toFixed(1)}</strong>
                  <span>
                    Based on {reviewData.count} eligible public{' '}
                    {reviewData.count === 1 ? 'review' : 'reviews'}
                  </span>
                </>
              ) : (
                <span>No eligible public reviews yet (0 reviews)</span>
              )}
            </div>
            {submissionNotice && (
              <p className="place-review-status" role="status">
                {submissionNotice}
              </p>
            )}
            {reviewError && (
              <p className="review-inline-error" role="alert">
                {reviewError}
              </p>
            )}
            {!loadingReviews && !reviewError && reviewData.reviews.length === 0 ? (
              <div className="place-review-empty">
                No reviews yet for {place.subtitle}. Reviewing is optional — share your experience
                anytime without receipts, photos, or an itinerary booking.
              </div>
            ) : (
              <div className="place-review-list">
                {reviewData.reviews.map((review) => (
                  <article key={review.id} className="place-review-card">
                    <div className="place-review-meta">
                      <span>
                        <strong>Traveler</strong>
                        {review.submittedAt ? ` · ${formatReviewDate(review.submittedAt)}` : ''}
                      </span>
                      <span className="place-review-stars" aria-label={`Rated ${review.rating} out of 5`}>
                        {renderStars(review.rating)} {review.rating}.0
                      </span>
                    </div>
                    <p>{review.content}</p>
                    {review.photos && review.photos.length > 0 && (
                      <div className="place-review-photos" aria-label="Review photos">
                        {review.photos.map((photo, index) => (
                          <button
                            key={photo.id}
                            type="button"
                            className="place-review-photo-btn"
                            aria-label={`View review photo ${index + 1}`}
                            onClick={() => setActivePhotoUrl(photo.url)}
                          >
                            <img
                              src={photo.url}
                              alt={`Traveler photo ${index + 1} for ${place.subtitle}`}
                              loading="lazy"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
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
      {modalTab && (
        <ReviewModal
          recordId={place.id}
          placeName={place.subtitle}
          initialTab={modalTab}
          onClose={() => setModalTab(null)}
          onSubmitted={handleReviewSubmitted}
          onExpired={onExpired}
        />
      )}
      {activePhotoUrl && (
        <div
          className="review-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Full-size review photo"
          onClick={(event) => {
            if (event.target === event.currentTarget) setActivePhotoUrl(null);
          }}
        >
          <div className="review-lightbox-content">
            <button
              type="button"
              className="review-lightbox-close"
              aria-label="Close photo preview"
              onClick={() => setActivePhotoUrl(null)}
            >
              ×
            </button>
            <img src={activePhotoUrl} alt={`Traveler photo for ${place.subtitle}`} />
          </div>
        </div>
      )}
    </main>
  );
}
