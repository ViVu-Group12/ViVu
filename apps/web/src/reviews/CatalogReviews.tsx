import { useEffect, useId, useRef, useState } from 'react';
import { api } from '../api';
import { DiscoveryReviewsSection } from '../sprint3/reviews/DiscoveryReviewsSection';
import { ReviewSummaryPanel } from './ReviewSummaryPanel';

type Original = { id: string; content: string; submittedAt: string | null };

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
  const [rows, setRows] = useState<Original[]>();
  const [state, setState] = useState<'idle' | 'loading' | 'failed' | 'ready'>('idle');
  const controller = useRef<AbortController>();
  useEffect(() => () => controller.current?.abort(), []);

  const target = useRef<string>();
  useEffect(() => {
    if (state === 'ready' || state === 'failed') {
      const section = document.getElementById(originalsId);
      const review = target.current ? document.getElementById('review-' + target.current) : null;
      (review ?? section)?.focus();
    }
  }, [state, originalsId, rows]);
  async function read(id?: string) {
    controller.current?.abort();
    target.current = id;
    const { signal } = (controller.current = new AbortController());
    setState('loading');
    setRows(undefined);
    try {
      const page = await api<{ reviews: Original[] }>(
        '/discovery/' + encodeURIComponent(recordId) + '/reviews',
        { signal },
      );
      if (signal.aborted) return;
      setRows(page.reviews);
      setState('ready');
    } catch {
      if (!signal.aborted) setState('failed');
    }
  }

  return (
    <div className="explore-detail-section">
      <ReviewSummaryPanel recordId={recordId} originalsId={originalsId} onRead={read} />
      <DiscoveryReviewsSection
        recordId={recordId}
        recordName={recordName}
        useLiveApi
        autoLoad={false}
      />
      <section id={originalsId} tabIndex={-1}>
        <h3>Original reviews</h3>
        {state === 'loading' && <p role="status">Loading original reviews...</p>}
        {state === 'failed' && <p role="status">Original reviews are unavailable.</p>}
        {rows?.length === 0 && <p>No public reviews yet.</p>}
        {rows?.map((row) => (
          <article tabIndex={-1} id={'review-' + row.id} key={row.id}>
            {row.submittedAt && (
              <time dateTime={row.submittedAt}>{row.submittedAt.slice(0, 10)}</time>
            )}
            <p>{row.content}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
