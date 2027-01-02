import { useId, useState } from 'react';
import { DiscoveryReviewsSection } from '../sprint3/reviews/DiscoveryReviewsSection';
import { ReviewSummaryPanel } from './ReviewSummaryPanel';

type Props = {
  recordId: string;
  recordName?: string;
  onExpired?: () => void;
};

export function CatalogReviews(props: Props) {
  return <RecordReviews key={props.recordId} {...props} />;
}

function RecordReviews({ recordId, recordName = 'this place', onExpired }: Props) {
  const originalsId = useId();
  const [target, setTarget] = useState<{ id?: string }>();
  const [summaryVersion, setSummaryVersion] = useState(0);
  return (
    <div className="explore-detail-section">
      <ReviewSummaryPanel
        key={summaryVersion}
        recordId={recordId}
        onExpired={onExpired}
        originalsId={originalsId}
        onRead={(id) => setTarget({ id })}
      />
      <DiscoveryReviewsSection
        recordId={recordId}
        onExpired={onExpired}
        recordName={recordName}
        useLiveApi
        listId={originalsId}
        focusTarget={target}
        onPublished={() => setSummaryVersion((v) => v + 1)}
      />
    </div>
  );
}
