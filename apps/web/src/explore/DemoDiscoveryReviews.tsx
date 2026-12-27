import { useState } from 'react';
import { fixturePublicReviews, fixtureReviewSummary } from './demoReviewData';
import type { ReviewClaim } from './demoReviewData';
import { reviewTranslations, t, translatePolarity, tx } from './demoDetailTranslations';
import type { Language } from './demoDetailTranslations';
import './reviews-section.css';
type Props = { recordId: string; recordName: string; language: Language };

function formatShortDate(iso: string | undefined, language: Language): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US');
}

export function DemoDiscoveryReviews({ recordId, recordName, language }: Props) {
  const reviewPage = fixturePublicReviews;
  const summary = fixtureReviewSummary;
  const [highlightedReviewId, setHighlightedReviewId] = useState<string | null>(null);

  function jumpToReview(reviewId: string) {
    setHighlightedReviewId(reviewId);
    const element = document.getElementById(`public-review-${recordId}-${reviewId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      element.focus();
    }
  }

  function renderClaimList(claims: ReviewClaim[], title: string) {
    if (claims.length === 0) return null;
    return (
      <div className="rev-claim-group">
        <h4>{title}</h4>
        <ul>
          {claims.map((claim, index) => (
            <li key={`${claim.aspect}-${index}`} className="rev-claim-item">
              <div className="rev-claim-head">
                <span className={`rev-polarity rev-polarity--${claim.polarity.toLowerCase()}`}>
                  {translatePolarity(claim.polarity, language)}
                </span>
                <span>{claim.text}</span>
              </div>
              {claim.importanceRationale && (
                <small className="rev-muted">{claim.importanceRationale}</small>
              )}
              <div className="rev-evidence-links">
                {claim.sourceReferences.length > 0
                  ? claim.sourceReferences.map((ref) => (
                      <button
                        key={ref.reviewId}
                        type="button"
                        className="rev-evidence-btn"
                        onClick={() => jumpToReview(ref.reviewId)}
                      >
                        {t(language, reviewTranslations.viewEvidencePrefix)}
                        {ref.reviewId}
                        {ref.excerpt ? ` · “${ref.excerpt}”` : ''}
                      </button>
                    ))
                  : claim.sourceReviewIds.map((id) => (
                      <button
                        key={id}
                        type="button"
                        className="rev-evidence-btn"
                        onClick={() => jumpToReview(id)}
                      >
                        {t(language, reviewTranslations.viewEvidencePrefix)}
                        {id}
                      </button>
                    ))}
              </div>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <section
      className="rev-section"
      aria-label={tx(
        language,
        `Reviews and summary for ${recordName}`,
        `Đánh giá và tóm tắt cho ${recordName}`,
      )}
    >
      <div className="rev-header">
        <div>
          <h3>{t(language, reviewTranslations.heading)}</h3>
          <p className="rev-rating-headline">
            {reviewPage.count > 0 && reviewPage.averageRating !== null ? (
              <>
                <strong>★ {reviewPage.averageRating.toFixed(1)}</strong> ·{' '}
                {tx(
                  language,
                  `${reviewPage.count} public ${reviewPage.count === 1 ? 'review' : 'reviews'}`,
                  `${reviewPage.count} đánh giá công khai`,
                )}
              </>
            ) : (
              <span>{t(language, reviewTranslations.noPublicReviewsCount)}</span>
            )}
          </p>
        </div>
      </div>

      <p className="rev-muted">{t(language, reviewTranslations.demoNotice)}</p>

      {/* Evidence-linked review summary */}
      <div className="rev-summary-card" aria-label={t(language, reviewTranslations.summaryTitle)}>
        <div className="rev-summary-header">
          <h4>{t(language, reviewTranslations.summaryTitle)}</h4>
          {summary.status === 'AVAILABLE' && (
            <small className="rev-muted">
              {tx(
                language,
                summary.coverageDescription,
                'Dựa trên ' + summary.analyzedDistinctReviews + ' đánh giá công khai đủ điều kiện.',
              )}
              {summary.generatedAt
                ? ` · ${t(language, reviewTranslations.updatedPrefix)} ${formatShortDate(summary.generatedAt, language)}`
                : ''}
            </small>
          )}
        </div>

        {summary.status === 'NO_REVIEWS' && (
          <p className="rev-state-note" role="status">
            {t(language, reviewTranslations.noReviewsSummaryNote)}
          </p>
        )}

        {summary.status === 'UNAVAILABLE' && (
          <p className="rev-state-note" role="status">
            {t(language, reviewTranslations.unavailableSummaryNote)}
          </p>
        )}

        {summary.status === 'AVAILABLE' && (
          <div className="rev-summary-body">
            {renderClaimList(summary.overview, t(language, reviewTranslations.overviewTitle))}
            {renderClaimList(summary.pros, t(language, reviewTranslations.prosTitle))}
            {renderClaimList(summary.cons, t(language, reviewTranslations.consTitle))}
            {renderClaimList(summary.notableDetails, t(language, reviewTranslations.notableTitle))}
          </div>
        )}
      </div>

      {/* Public review list */}
      <div className="rev-list-block">
        <h4>
          {tx(
            language,
            `Public reviews (${reviewPage.count})`,
            `Danh sách đánh giá công khai (${reviewPage.count})`,
          )}
        </h4>
        {reviewPage.reviews.length === 0 ? (
          <p className="rev-state-note">{t(language, reviewTranslations.emptyReviewsList)}</p>
        ) : (
          <ul className="rev-list">
            {reviewPage.reviews.map((review) => (
              <li
                key={review.id}
                id={`public-review-${recordId}-${review.id}`}
                tabIndex={-1}
                className={`rev-item ${highlightedReviewId === review.id ? 'is-highlighted' : ''}`}
              >
                <div className="rev-item-head">
                  <strong>
                    {'★'.repeat(review.rating)}
                    {'☆'.repeat(Math.max(0, 5 - review.rating))} ({review.rating}/5)
                  </strong>
                  <small className="rev-muted">
                    #{review.id}
                    {review.submittedAt
                      ? ` · ${formatShortDate(review.submittedAt, language)}`
                      : ''}
                  </small>
                </div>
                <p>{review.content}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
