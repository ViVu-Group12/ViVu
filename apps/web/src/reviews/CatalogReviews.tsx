import { useId, useState } from 'react';
import { DiscoveryReviewsSection } from '../sprint3/reviews/DiscoveryReviewsSection';
import type { PublicReviewPage } from '../sprint3/types';
import { ReviewSummaryPanel } from './ReviewSummaryPanel';

export function CatalogReviews({
  recordId,
  recordName = 'this place',
  onReviewPageChange,
  onExpired,
}: {
  recordId: string;
  recordName?: string;
  onReviewPageChange?: (page: PublicReviewPage) => void;
  onExpired?: () => void;
}) {
  return (
    <RecordReviews
      key={recordId}
      recordId={recordId}
      recordName={recordName}
      onReviewPageChange={onReviewPageChange}
      onExpired={onExpired}
    />
  );
}

function RecordReviews({
  recordId,
  recordName,
  onReviewPageChange,
  onExpired,
}: {
  recordId: string;
  recordName: string;
  onReviewPageChange?: (page: PublicReviewPage) => void;
  onExpired?: () => void;
}) {
  const originalsId = useId();
  const [target, setTarget] = useState<{ id?: string }>();
  const [summaryVersion, setSummaryVersion] = useState(0);
  return (
    <div className="explore-detail-section">
      <ReviewSummaryPanel
        key={summaryVersion}
        recordId={recordId}
        originalsId={originalsId}
        onRead={(id) => setTarget({ id })}
      />
      <DiscoveryReviewsSection
        recordId={recordId}
        recordName={recordName}
        useLiveApi
        listId={originalsId}
        focusTarget={target}
        onPublished={() => setSummaryVersion((v) => v + 1)}
        onReviewPageChange={onReviewPageChange}
        onExpired={onExpired}
      />
    </div>
  );
}
