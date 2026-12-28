import { useId, useState } from 'react';
import { DiscoveryReviewsSection } from '../sprint3/reviews/DiscoveryReviewsSection';
import { ReviewSummaryPanel } from './ReviewSummaryPanel';

export function CatalogReviews({
  recordId,
  recordName = 'this place',
}: {
  recordId: string;
  recordName?: string;
}) {
  return <RecordReviews key={recordId} recordId={recordId} recordName={recordName} />;
}

function RecordReviews({ recordId, recordName }: { recordId: string; recordName: string }) {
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
      />
    </div>
  );
}
