import { useId, useState } from 'react';
import { DiscoveryReviewsSection } from '../sprint3/reviews/DiscoveryReviewsSection';
import type { PublicReviewPage, ReviewSummary } from '../sprint3/types';
import { ReviewSummaryPanel } from './ReviewSummaryPanel';

export function CatalogReviews({
  recordId,
  recordName = 'this place',
  fallbackReviewPage,
  fallbackSummary,
  language,
  onLiveStatsChange,
}: {
  recordId: string;
  recordName?: string;
  fallbackReviewPage?: PublicReviewPage;
  fallbackSummary?: ReviewSummary;
  language?: 'en' | 'vi';
  onLiveStatsChange?: (stats: { count: number; averageRating: number | null }) => void;
}) {
  return (
    <RecordReviews
      key={recordId}
      recordId={recordId}
      recordName={recordName}
      fallbackReviewPage={fallbackReviewPage}
      fallbackSummary={fallbackSummary}
      language={language}
      onLiveStatsChange={onLiveStatsChange}
    />
  );
}

function RecordReviews({
  recordId,
  recordName,
  fallbackReviewPage,
  fallbackSummary,
  language,
  onLiveStatsChange,
}: {
  recordId: string;
  recordName: string;
  fallbackReviewPage?: PublicReviewPage;
  fallbackSummary?: ReviewSummary;
  language?: 'en' | 'vi';
  onLiveStatsChange?: (stats: { count: number; averageRating: number | null }) => void;
}) {
  const originalsId = useId();
  const [target, setTarget] = useState<{ id?: string }>();
  const [summaryVersion, setSummaryVersion] = useState(0);
  const [liveEmpty, setLiveEmpty] = useState(true);
  return (
    <DiscoveryReviewsSection
      summary={
        <ReviewSummaryPanel
          key={summaryVersion}
          recordId={recordId}
          originalsId={originalsId}
          onRead={(id) => setTarget({ id })}
          fallbackSummary={fallbackSummary}
          showingFallback={liveEmpty}
          language={language}
        />
      }
      recordId={recordId}
      recordName={recordName}
      useLiveApi
      listId={originalsId}
      focusTarget={target}
      fallbackReviewPage={fallbackReviewPage}
      languageOverride={language}
      onReviewPageChange={(page) => {
        setLiveEmpty(page.count === 0);
        onLiveStatsChange?.({ count: page.count, averageRating: page.averageRating });
      }}
      onPublished={() => setSummaryVersion((v) => v + 1)}
    />
  );
}
