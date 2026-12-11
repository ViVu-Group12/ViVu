import { useId, useState } from 'react';
import { api } from '../api';

type Claim = {
  text: string;
  polarity: 'POSITIVE' | 'NEGATIVE' | 'MIXED';
  sourceReviewIds: string[];
  sourceReferences: { reviewId: string; excerpt: string; reviewDate: string | null }[];
};

type ReviewSummary = {
  status: 'AVAILABLE' | 'NO_REVIEWS' | 'UNAVAILABLE';
  overview: Claim[];
  pros: Claim[];
  cons: Claim[];
  notableDetails: Claim[];
  coverageDescription: string;
};

const polarities = { POSITIVE: 'Strength', NEGATIVE: 'Concern', MIXED: 'Mixed report' };

export function ReviewSummaryPanel({
  recordId,
  originalsId,
}: {
  recordId: string;
  originalsId: string;
}) {
  return <RecordSummary key={recordId} recordId={recordId} originalsId={originalsId} />;
}

function RecordSummary({ recordId, originalsId }: { recordId: string; originalsId: string }) {
  const heading = useId();
  const [summary, setSummary] = useState<ReviewSummary>();
  const [status, setStatus] = useState<'idle' | 'loading' | 'failed' | 'loaded'>('idle');

  async function load() {
    setSummary(undefined);
    setStatus('loading');
    try {
      setSummary(
        await api<ReviewSummary>(
          '/v1/discovery/' + encodeURIComponent(recordId) + '/review-summary',
        ),
      );
      setStatus('loaded');
    } catch {
      setStatus('failed');
    }
  }

  return (
    <section aria-labelledby={heading}>
      <h2 id={heading}>AI review summary</h2>
      <button type="button" disabled={status === 'loading'} onClick={() => void load()}>
        {status === 'loaded' && summary?.status === 'AVAILABLE'
          ? 'Refresh summary'
          : 'Get review summary'}
      </button>{' '}
      <a href={'#' + originalsId}>Read original reviews</a>
      {status === 'loading' && <p role="status">Loading review summary…</p>}
      {(status === 'failed' || summary?.status === 'UNAVAILABLE') && (
        <p role="status">Summary unavailable. You can still read the original reviews.</p>
      )}
      {summary?.status === 'NO_REVIEWS' && <p role="status">No eligible reviews yet.</p>}
      {summary?.status === 'AVAILABLE' && (
        <>
          <p>{summary.coverageDescription}</p>
          <ClaimList title="Notable reports" claims={summary.notableDetails} showPolarity />
          <ClaimList title="Overview" claims={summary.overview} />
          <ClaimList title="Common positives" claims={summary.pros} />
          <ClaimList title="Common negatives" claims={summary.cons} />
        </>
      )}
    </section>
  );
}

function ClaimList({
  title,
  claims,
  showPolarity = false,
}: {
  title: string;
  claims: Claim[];
  showPolarity?: boolean;
}) {
  if (claims.length === 0) return null;
  return (
    <section>
      <h3>{title}</h3>
      <ul>
        {claims.map((claim, index) => (
          <li key={index}>
            {showPolarity && <strong>{polarities[claim.polarity]} </strong>}
            {claim.text}
            {claim.sourceReferences.map((source) => (
              <details key={source.reviewId}>
                <summary>
                  {source.reviewDate
                    ? 'Source review from ' + source.reviewDate.slice(0, 10)
                    : 'Source review'}
                </summary>
                <blockquote>{source.excerpt}</blockquote>
                <a href={'#review-' + source.reviewId}>Open original review</a>
              </details>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
