import { useEffect, useId, useRef, useState } from 'react';
import { api, ApiFailure } from '../api';
import './review-summary.css';

type Claim = {
  text: string;
  aspect: string;
  polarity: 'POSITIVE' | 'NEGATIVE' | 'MIXED';
  sourceReviewIds: string[];
  sourceReferences: {
    reviewId: string;
    excerpt: string;
    reviewDate: string | null;
    sourceUrl?: string | null;
  }[];
};

type ReviewSummary = {
  status: 'AVAILABLE' | 'NO_REVIEWS' | 'UNAVAILABLE';
  overview: Claim[];
  pros: Claim[];
  cons: Claim[];
  notableDetails: Claim[];
  coverageDescription: string;
  generatedAt: string | null;
};

const polarities = { POSITIVE: 'Strength', NEGATIVE: 'Concern', MIXED: 'Mixed report' };

type SummaryProps = {
  recordId: string;
  originalsId: string;
  onRead?: (id?: string) => void;
  onExpired?: () => void;
};

export function ReviewSummaryPanel(props: SummaryProps) {
  return <RecordSummary key={props.recordId} {...props} />;
}

function RecordSummary({ recordId, originalsId, onRead, onExpired }: SummaryProps) {
  const heading = useId();
  const controller = useRef<AbortController>();
  useEffect(() => () => controller.current?.abort(), []);
  const [failure, setFailure] = useState('');
  const [summary, setSummary] = useState<ReviewSummary>();
  const [status, setStatus] = useState<'idle' | 'loading' | 'failed' | 'loaded'>('idle');

  async function load() {
    controller.current?.abort();
    const { signal } = (controller.current = new AbortController());
    setSummary(undefined);
    setStatus('loading');
    try {
      const result = await api<ReviewSummary>(
        '/v1/discovery/' + encodeURIComponent(recordId) + '/review-summary',
        { signal },
      );
      if (signal.aborted) return;
      setSummary(result);
      setStatus('loaded');
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof ApiFailure && error.status === 401 && onExpired) return onExpired();
      setFailure(
        error instanceof ApiFailure && error.status === 429
          ? 'Too many requests. Try again in ' + (error.retryAfter ?? 60) + ' seconds.'
          : error instanceof ApiFailure && error.status === 401
            ? 'Sign in to read review summaries.'
            : 'Summary unavailable.',
      );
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
      {onRead ? (
        <button type="button" onClick={() => onRead()}>
          Read original reviews
        </button>
      ) : (
        <a href={'#' + originalsId}>Read original reviews</a>
      )}
      {status === 'loading' && <p role="status">Loading review summary…</p>}
      {(status === 'failed' || summary?.status === 'UNAVAILABLE') && (
        <p role="status">{status === 'failed' ? failure : 'Summary unavailable.'}</p>
      )}
      {summary?.status === 'NO_REVIEWS' && <p role="status">No eligible reviews yet.</p>}
      {summary?.status === 'AVAILABLE' && (
        <>
          <p>{summary.coverageDescription}</p>
          {summary.generatedAt && (
            <p>
              Generated{' '}
              <time dateTime={summary.generatedAt}>
                {new Date(summary.generatedAt).toLocaleString()}
              </time>
            </p>
          )}
          <ClaimList
            onRead={onRead}
            title="Notable reports"
            claims={summary.notableDetails}
            showPolarity
          />
          <ClaimList onRead={onRead} title="Overview" claims={summary.overview} />
          <ClaimList onRead={onRead} title="Common positives" claims={summary.pros} />
          <ClaimList onRead={onRead} title="Common negatives" claims={summary.cons} />
        </>
      )}
    </section>
  );
}

function ClaimList({
  title,
  claims,
  showPolarity = false,
  onRead,
}: {
  title: string;
  claims: Claim[];
  showPolarity?: boolean;
  onRead?: (id?: string) => void;
}) {
  if (claims.length === 0) return null;
  return (
    <section>
      <h3>{title}</h3>
      <ul>
        {claims.map((claim, index) => (
          <li key={index}>
            {showPolarity && (
              <strong className={'review-polarity ' + claim.polarity}>
                {polarities[claim.polarity]}
              </strong>
            )}
            {claim.aspect && (
              <span className="review-aspect">
                {claim.aspect.replaceAll('_', ' ').toLowerCase()}
              </span>
            )}{' '}
            {claim.text}
            {claim.sourceReferences.map((source) => (
              <details key={source.reviewId}>
                <summary>
                  {source.reviewDate
                    ? 'Source review from ' + source.reviewDate.slice(0, 10)
                    : 'Source review'}
                </summary>
                <blockquote>{source.excerpt}</blockquote>
                {source.sourceUrl?.startsWith('https://') ? (
                  <a href={source.sourceUrl} target="_blank" rel="noopener noreferrer">
                    Open original review
                  </a>
                ) : onRead ? (
                  <button type="button" onClick={() => onRead(source.reviewId)}>
                    Open original review
                  </button>
                ) : (
                  <a href={'#review-' + source.reviewId}>Open original review</a>
                )}
              </details>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
