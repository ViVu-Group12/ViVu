import { useState } from 'react';
import { fixturePublicReviews, fixtureReviewSummary } from './demoReviewData';
import type { PublicReview, PublicReviewPage, ReviewClaim } from './demoReviewData';
import { reviewTranslations, t, translatePolarity, tx } from './demoDetailTranslations';
import type { Language } from './demoDetailTranslations';
import './reviews-section.css';
const ALLOWED_EVIDENCE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;

type Props = { recordId: string; recordName: string; language: Language };

function formatShortDate(iso: string | undefined, language: Language): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US');
}

function recalculateReviewStats(reviews: PublicReview[]): PublicReviewPage {
  if (reviews.length === 0) return { reviews: [], count: 0, averageRating: null };
  const sum = reviews.reduce((acc, item) => acc + item.rating, 0);
  return {
    reviews,
    count: reviews.length,
    averageRating: Math.round((sum / reviews.length) * 10) / 10,
  };
}

export function DemoDiscoveryReviews({ recordId, recordName, language }: Props) {
  const [reviewPage, setReviewPage] = useState<PublicReviewPage>(fixturePublicReviews);
  const summary = fixtureReviewSummary;
  const [highlightedReviewId, setHighlightedReviewId] = useState<string | null>(null);

  // Optional review form state
  const [formOpen, setFormOpen] = useState(false);
  const [rating, setRating] = useState<number>(5);
  const [content, setContent] = useState('');

  const [evidenceFileName, setEvidenceFileName] = useState('');

  const [uploadError, setUploadError] = useState('');

  const [submitStatus, setSubmitStatus] = useState('');
  const [submitError, setSubmitError] = useState('');

  function jumpToReview(reviewId: string) {
    setHighlightedReviewId(reviewId);
    const element = document.getElementById(`public-review-${recordId}-${reviewId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      element.focus();
    }
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setUploadError('');
    if (!file) return;
    if (!ALLOWED_EVIDENCE_TYPES.includes(file.type)) {
      setEvidenceFileName('');
      setUploadError(t(language, reviewTranslations.unsupportedFileError));
      return;
    }
    if (file.size > MAX_EVIDENCE_BYTES) {
      setEvidenceFileName('');
      setUploadError(t(language, reviewTranslations.fileTooLargeError));
      return;
    }

    setEvidenceFileName(file.name);
  }
  function handleSubmitReview(event: React.FormEvent) {
    event.preventDefault();

    const trimmed = content.trim();
    if (trimmed.length < 10) {
      setSubmitError(t(language, reviewTranslations.minLengthError));
      return;
    }
    const created: PublicReview = {
      id: `rev-${Date.now()}`,
      rating,
      content: trimmed,
      submittedAt: new Date().toISOString(),
    };
    setReviewPage((prev) => recalculateReviewStats([created, ...prev.reviews]));
    setContent('');
    setRating(5);

    setEvidenceFileName('');
    setUploadError('');
    setFormOpen(false);
    setSubmitStatus(
      tx(language, 'Review added to this demo session.', 'Đã thêm đánh giá vào phiên demo này.'),
    );
    setSubmitError('');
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
        <button
          type="button"
          className="rev-primary-btn"
          aria-expanded={formOpen}
          onClick={() => {
            setFormOpen((prev) => !prev);
            setSubmitError('');
          }}
        >
          {formOpen
            ? t(language, reviewTranslations.closeForm)
            : t(language, reviewTranslations.writeReview)}
        </button>
      </div>

      <p className="rev-muted">{t(language, reviewTranslations.optionalNotice)}</p>

      {submitStatus && (
        <p className="rev-status" role="status">
          {submitStatus}
        </p>
      )}

      {formOpen && (
        <form
          className="rev-form"
          aria-label={t(language, reviewTranslations.formAria)}
          onSubmit={(event) => void handleSubmitReview(event)}
        >
          <div className="rev-form-row">
            <label htmlFor={`rev-rating-${recordId}`}>
              {t(language, reviewTranslations.ratingLabel)}
            </label>
            <select
              id={`rev-rating-${recordId}`}
              value={rating}

              onChange={(event) => setRating(Number(event.target.value))}
            >
              {[5, 4, 3, 2, 1].map((stars) => (
                <option key={stars} value={stars}>
                  {stars}{' '}
                  {language === 'en' && stars === 1
                    ? 'star'
                    : t(language, reviewTranslations.starsUnit)}
                </option>
              ))}
            </select>
          </div>

          <label>
            {t(language, reviewTranslations.contentLabel)}
            <textarea
              rows={3}
              value={content}
              placeholder={t(language, reviewTranslations.contentPlaceholder)}

              onChange={(event) => setContent(event.target.value)}
            />
          </label>

          <div className="rev-upload-box">
            <label htmlFor={`rev-evidence-${recordId}`}>
              {t(language, reviewTranslations.evidenceLabel)}
            </label>
            <input
              id={`rev-evidence-${recordId}`}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf"

              onChange={(event) => void handleFileChange(event)}
            />
            <small className="rev-muted">
              {t(language, reviewTranslations.evidencePrivacyNote)}
            </small>

            {evidenceFileName && !uploadError && (
              <p className="rev-upload-ok" role="status">
                {t(language, reviewTranslations.attachedPrefix)} {evidenceFileName}
                <button
                  type="button"
                  className="rev-text-btn"
                  onClick={() => {
                    setEvidenceFileName('');
                  }}
                >
                  {t(language, reviewTranslations.removeFile)}
                </button>
              </p>
            )}
            {uploadError && (
              <p className="rev-error" role="alert">
                {uploadError}
              </p>
            )}
          </div>

          {submitError && (
            <p className="rev-error" role="alert">
              {submitError}
            </p>
          )}

          <div className="rev-form-actions">
            <button type="submit" className="rev-primary-btn">
              {t(language, reviewTranslations.submitButton)}
            </button>
            <button
              type="button"
              className="rev-secondary-btn"

              onClick={() => setFormOpen(false)}
            >
              {t(language, reviewTranslations.cancelButton)}
            </button>
          </div>
        </form>
      )}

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
