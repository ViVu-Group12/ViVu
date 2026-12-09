import { useEffect, useState } from 'react';
import { ApiFailure } from '../../api';
import { reviewsApi } from '../api';
import { fixturePublicReviews, fixtureReviewSummary } from '../fixtures';
import { useI18n } from '../../i18n/useI18n';
import type { Language } from '../../i18n/useI18n';
import { reviewTranslations, t, translatePolarity, tx } from '../../i18n/sprint3Translations';
import type { PublicReview, PublicReviewPage, ReviewClaim, ReviewSummary } from '../types';
import './reviews-section.css';

const ALLOWED_EVIDENCE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;

type Props = {
  recordId: string;
  recordName: string;
  useLiveApi?: boolean;
  initialReviewPage?: PublicReviewPage;
  initialSummary?: ReviewSummary;
  simulateUploadError?: boolean;
  onExpired?: () => void;
};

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

export function DiscoveryReviewsSection({
  recordId,
  recordName,
  useLiveApi = false,
  initialReviewPage,
  initialSummary,
  simulateUploadError = false,
  onExpired,
}: Props) {
  const { language } = useI18n();
  const [reviewPage, setReviewPage] = useState<PublicReviewPage>(
    () =>
      initialReviewPage ??
      (useLiveApi ? { reviews: [], count: 0, averageRating: null } : fixturePublicReviews),
  );
  const [summary, setSummary] = useState<ReviewSummary>(() => {
    const base =
      initialSummary ??
      (useLiveApi
        ? {
            ...fixtureReviewSummary,
            recordId,
            status: 'UNAVAILABLE' as const,
            overview: [],
            pros: [],
            cons: [],
            notableDetails: [],
            analyzedDistinctReviews: 0,
          }
        : fixtureReviewSummary);
    return { ...base, recordId };
  });

  useEffect(() => {
    if (!useLiveApi) return;
    let active = true;
    void Promise.allSettled([
      reviewsApi.listReviews(recordId),
      reviewsApi.getSummary(recordId),
    ]).then(([revRes, sumRes]) => {
      if (!active) return;
      if (revRes.status === 'fulfilled' && Array.isArray(revRes.value?.reviews)) {
        setReviewPage(revRes.value);
      }
      if (sumRes.status === 'fulfilled' && typeof sumRes.value?.status === 'string') {
        setSummary(sumRes.value);
      }
    });
    return () => {
      active = false;
    };
  }, [useLiveApi, recordId]);

  const [highlightedReviewId, setHighlightedReviewId] = useState<string | null>(null);

  // Optional review form state
  const [formOpen, setFormOpen] = useState(false);
  const [rating, setRating] = useState<number>(5);
  const [content, setContent] = useState('');
  const [evidenceId, setEvidenceId] = useState<string | null>(null);
  const [evidenceFileName, setEvidenceFileName] = useState('');
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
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

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setUploadError('');
    if (!file) return;
    if (!ALLOWED_EVIDENCE_TYPES.includes(file.type)) {
      setEvidenceId(null);
      setEvidenceFileName('');
      setUploadError(t(language, reviewTranslations.unsupportedFileError));
      return;
    }
    if (file.size > MAX_EVIDENCE_BYTES) {
      setEvidenceId(null);
      setEvidenceFileName('');
      setUploadError(t(language, reviewTranslations.fileTooLargeError));
      return;
    }

    setUploadingEvidence(true);
    try {
      if (simulateUploadError) {
        throw new Error(t(language, reviewTranslations.simulatedUploadError));
      }
      const uploaded = useLiveApi
        ? await reviewsApi.uploadEvidence(recordId, file)
        : { id: `ev-${Date.now()}`, fileName: file.name };
      setEvidenceId(uploaded.id);
      setEvidenceFileName(uploaded.fileName ?? file.name);
    } catch (error) {
      if (error instanceof ApiFailure && error.status === 401) {
        onExpired?.();
        return;
      }
      setEvidenceId(null);
      setEvidenceFileName('');
      setUploadError(
        error instanceof Error
          ? error.message
          : t(language, reviewTranslations.uploadFallbackError),
      );
    } finally {
      setUploadingEvidence(false);
    }
  }

  async function handleSubmitReview(event: React.FormEvent) {
    event.preventDefault();
    if (submitting || uploadingEvidence) return;
    const trimmed = content.trim();
    if (trimmed.length < 10) {
      setSubmitError(t(language, reviewTranslations.minLengthError));
      return;
    }
    setSubmitting(true);
    setSubmitError('');
    setSubmitStatus('');
    try {
      const payload = {
        rating,
        content: trimmed,
        ...(evidenceId ? { evidenceIds: [evidenceId] } : {}),
      };
      const created = useLiveApi
        ? await reviewsApi.submitReview(recordId, payload)
        : {
            id: `rev-${Date.now()}`,
            rating,
            content: trimmed,
            submittedAt: new Date().toISOString(),
          };
      // Never render private evidence fields in public state.
      const sanitizedPublic: PublicReview = {
        id: created.id,
        rating: created.rating,
        content: created.content,
        submittedAt: created.submittedAt,
      };
      setReviewPage((prev) => recalculateReviewStats([sanitizedPublic, ...prev.reviews]));
      setContent('');
      setRating(5);
      setEvidenceId(null);
      setEvidenceFileName('');
      setUploadError('');
      setFormOpen(false);
      setSubmitStatus(t(language, reviewTranslations.submitSuccess));
    } catch (error) {
      if (error instanceof ApiFailure && error.status === 401) {
        onExpired?.();
        return;
      }
      setSubmitError(
        error instanceof Error
          ? error.message
          : t(language, reviewTranslations.submitErrorFallback),
      );
    } finally {
      setSubmitting(false);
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
              disabled={submitting}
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
              disabled={submitting}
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
              disabled={submitting || uploadingEvidence}
              onChange={(event) => void handleFileChange(event)}
            />
            <small className="rev-muted">
              {t(language, reviewTranslations.evidencePrivacyNote)}
            </small>
            {uploadingEvidence && (
              <p role="status">{t(language, reviewTranslations.uploadingEvidence)}</p>
            )}
            {evidenceFileName && !uploadError && (
              <p className="rev-upload-ok" role="status">
                {t(language, reviewTranslations.attachedPrefix)} {evidenceFileName}
                <button
                  type="button"
                  className="rev-text-btn"
                  onClick={() => {
                    setEvidenceId(null);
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
            <button
              type="submit"
              className="rev-primary-btn"
              disabled={submitting || uploadingEvidence}
            >
              {submitting
                ? t(language, reviewTranslations.submitting)
                : t(language, reviewTranslations.submitButton)}
            </button>
            <button
              type="button"
              className="rev-secondary-btn"
              disabled={submitting}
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
              {summary.coverageDescription}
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
