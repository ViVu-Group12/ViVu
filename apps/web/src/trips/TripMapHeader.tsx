import { useFeatureNotice } from './futureFeature';

export type TripMapSummary = {
  title: string;
  destination: string;
  dayCount?: number;
  timezone?: string;
  activityCount?: number;
};

export function TripMapHeader({
  summary,
  activeView,
  onRecommended,
  onItinerary,
  disabled = false,
}: {
  summary: TripMapSummary;
  activeView: 'recommended' | 'itinerary';
  onRecommended?: () => void;
  onItinerary?: () => void;
  disabled?: boolean;
}) {
  const showFeature = useFeatureNotice();
  return (
    <header className="trip-map-header">
      <div className="trip-map-heading">
        <span className="trip-map-eyebrow">
          {summary.dayCount === undefined ? 'EXPLORE' : 'YOUR TRIP'} ·{' '}
          {summary.destination.toUpperCase()}
        </span>
        <h1>{summary.title}</h1>
        <p>
          {summary.dayCount === undefined
            ? 'Find places for your next trip.'
            : `${summary.dayCount} ${summary.dayCount === 1 ? 'day' : 'days'}${summary.timezone ? ` · ${summary.timezone}` : ''}`}
        </p>
      </div>
      <div className="trip-map-tabs planner-import-tabs" role="tablist" aria-label="Explore views">
        <button
          role="tab"
          aria-selected={activeView === 'recommended'}
          onClick={onRecommended}
          disabled={disabled}
        >
          Recommended
        </button>
        <button
          role="tab"
          aria-selected={activeView === 'itinerary'}
          onClick={onItinerary}
          disabled={disabled}
          aria-description={
            summary.activityCount === undefined
              ? undefined
              : `${summary.activityCount} activities in the selected day`
          }
        >
          Itinerary{' '}
          {summary.activityCount !== undefined && <b aria-hidden="true">{summary.activityCount}</b>}
        </button>
        <button
          role="tab"
          aria-selected={false}
          onClick={() => showFeature('saved')}
          disabled={disabled}
        >
          Saved
        </button>
      </div>
    </header>
  );
}
