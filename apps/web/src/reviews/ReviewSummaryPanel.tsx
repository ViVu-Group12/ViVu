import { useEffect, useId, useRef, useState } from 'react';
import { api, ApiFailure } from '../api';
import type { ReviewSummary as SampleReviewSummary } from '../sprint3/types';
import '../explore/reviews-section.css';
import './review-summary.css';

type Claim = {
  text: string;
  aspect: string;
  polarity: 'POSITIVE' | 'NEGATIVE' | 'MIXED';
  sourceReviewIds: string[];
  sourceReferences: {
    reviewId: string;
    excerpt?: string;
    reviewDate?: string | null;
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

export function ReviewSummaryPanel({
  recordId,
  originalsId,
  onRead,
  fallbackSummary,
  showingFallback = false,
  language = 'en',
}: {
  recordId: string;
  originalsId: string;
  onRead?: (id?: string) => void;
  fallbackSummary?: SampleReviewSummary;
  showingFallback?: boolean;
  language?: 'en' | 'vi';
}) {
  return (
    <RecordSummary
      key={recordId}
      recordId={recordId}
      originalsId={originalsId}
      onRead={onRead}
      fallbackSummary={fallbackSummary}
      showingFallback={showingFallback}
      language={language}
    />
  );
}

function RecordSummary({
  recordId,
  originalsId,
  onRead,
  fallbackSummary,
  showingFallback = false,
  language = 'en',
}: {
  recordId: string;
  originalsId: string;
  onRead?: (id?: string) => void;
  fallbackSummary?: SampleReviewSummary;
  showingFallback?: boolean;
  language?: 'en' | 'vi';
}) {
  const tx = (en: string, vi: string) => (language === 'vi' ? vi : en);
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

  const useFallback =
    Boolean(fallbackSummary) &&
    showingFallback &&
    (status === 'idle' || summary?.status === 'NO_REVIEWS');
  const activeSummary: ReviewSummary | undefined = useFallback
    ? {
        status: fallbackSummary!.status,
        overview: fallbackSummary!.overview,
        pros: fallbackSummary!.pros,
        cons: fallbackSummary!.cons,
        notableDetails: fallbackSummary!.notableDetails,
        coverageDescription: fallbackSummary!.coverageDescription,
        generatedAt: fallbackSummary!.generatedAt ?? null,
      }
    : summary;

  return (
    <section className="rev-summary-card" aria-labelledby={heading}>
      <div className="rev-summary-header">
        <h4 id={heading}>{tx('AI review summary', 'Tóm tắt đánh giá AI')}</h4>
        {activeSummary?.status === 'AVAILABLE' && (
          <small className="rev-muted">
            {activeSummary.coverageDescription}
            {activeSummary.generatedAt
              ? ` · ${tx('Updated', 'Cập nhật')} ${new Date(activeSummary.generatedAt).toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US')}`
              : ''}
            {useFallback ? ` · ${tx('Sample summary', 'Bản tóm tắt mẫu')}` : ''}
          </small>
        )}
      </div>
      <div className="rev-evidence-links">
        <button
          className="rev-evidence-btn"
          type="button"
          disabled={status === 'loading'}
          onClick={() => void load()}
        >
          {status === 'loaded' && summary?.status === 'AVAILABLE'
            ? tx('Refresh summary', 'Làm mới tóm tắt')
            : tx('Get review summary', 'Tạo tóm tắt đánh giá')}
        </button>{' '}
        {onRead ? (
          <button className="rev-evidence-btn" type="button" onClick={() => onRead()}>
            {tx('Read original reviews', 'Xem đánh giá gốc')}
          </button>
        ) : (
          <a href={'#' + originalsId}>{tx('Read original reviews', 'Xem đánh giá gốc')}</a>
        )}
      </div>
      {status === 'loading' && (
        <p className="rev-state-note" role="status">
          {tx('Loading review summary…', 'Đang tải tóm tắt đánh giá…')}
        </p>
      )}
      {!useFallback && (status === 'failed' || summary?.status === 'UNAVAILABLE') && (
        <p className="rev-state-note" role="status">
          {status === 'failed' ? failure : 'Summary unavailable.'}
        </p>
      )}
      {!useFallback && summary?.status === 'NO_REVIEWS' && (
        <p className="rev-state-note" role="status">
          No eligible reviews yet.
        </p>
      )}
      {activeSummary?.status === 'AVAILABLE' && (
        <div className="rev-summary-body">
          <ClaimList
            onRead={onRead}
            title={tx('Notable reports', 'Ghi nhận đáng chú ý')}
            claims={activeSummary.notableDetails}
            showPolarity
            language={language}
          />
          <ClaimList
            onRead={onRead}
            title={tx('Overview', 'Tổng quan')}
            claims={activeSummary.overview}
            language={language}
          />
          <ClaimList
            onRead={onRead}
            title={tx('Common pros', 'Điểm cộng nổi bật')}
            claims={activeSummary.pros}
            language={language}
          />
          <ClaimList
            onRead={onRead}
            title={tx('Common cons', 'Điểm trừ cần lưu ý')}
            claims={activeSummary.cons}
            language={language}
          />
        </div>
      )}
    </section>
  );
}

function ClaimList({
  title,
  claims,
  showPolarity = false,
  onRead,
  language = 'en',
}: {
  title: string;
  claims: Claim[];
  showPolarity?: boolean;
  onRead?: (id?: string) => void;
  language?: 'en' | 'vi';
}) {
  if (claims.length === 0) return null;
  const polarityLabel = (polarity: Claim['polarity']) =>
    showPolarity
      ? polarities[polarity]
      : language === 'vi'
        ? { POSITIVE: 'Điểm cộng', NEGATIVE: 'Lưu ý', MIXED: 'Đa chiều' }[polarity]
        : { POSITIVE: 'Positive', NEGATIVE: 'Watch out', MIXED: 'Mixed' }[polarity];
  return (
    <section className="rev-claim-group">
      <h4>{title}</h4>
      <ul>
        {claims.map((claim, index) => (
          <li className="rev-claim-item" key={index}>
            <div className="rev-claim-head">
              {claim.polarity && (
                <strong className={'rev-polarity rev-polarity--' + claim.polarity.toLowerCase()}>
                  {polarityLabel(claim.polarity)}
                </strong>
              )}
              {claim.aspect && (
                <span className="review-aspect">
                  {claim.aspect.replaceAll('_', ' ').toLowerCase()}
                </span>
              )}
              <span>{claim.text}</span>
            </div>
            {claim.sourceReferences.map((source) => (
              <details key={source.reviewId}>
                <summary className="rev-evidence-btn">
                  <span>
                    {source.reviewDate
                      ? 'Source review from ' + source.reviewDate.slice(0, 10)
                      : language === 'vi'
                        ? 'Xem dẫn chứng'
                        : 'Source review'}
                  </span>
                  {source.excerpt ? ` · “${source.excerpt}”` : ''}
                </summary>
                {source.sourceUrl?.startsWith('https://') ? (
                  <a href={source.sourceUrl} target="_blank" rel="noopener noreferrer">
                    {language === 'vi' ? 'Mở đánh giá gốc' : 'Open original review'}
                  </a>
                ) : onRead ? (
                  <button
                    className="rev-evidence-btn"
                    type="button"
                    onClick={() => onRead(source.reviewId)}
                  >
                    {language === 'vi' ? 'Mở đánh giá gốc' : 'Open original review'}
                  </button>
                ) : (
                  <a href={'#review-' + source.reviewId}>
                    {language === 'vi' ? 'Mở đánh giá gốc' : 'Open original review'}
                  </a>
                )}
              </details>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
