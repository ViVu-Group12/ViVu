import { useEffect, useRef, useState } from 'react';
import { ApiFailure } from '../../api';
import { useI18n } from '../../i18n/useI18n';
import type { Language } from '../../i18n/useI18n';
import { createIdempotencyKey, reviewsApi } from '../../reviews/api';
import { reviewTranslations, t, tx } from '../../reviews/translations';
import { fixturePublicReviews } from '../fixtures';
import type { EvidenceKind, PublicReview, PublicReviewPage } from '../types';
import './reviews-section.css';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_EVIDENCE_TYPES = [...ALLOWED_IMAGE_TYPES, 'application/pdf'];
const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;

type Props = {
  recordId: string;
  recordName: string;
  useLiveApi?: boolean;
  autoLoad?: boolean;
  initialReviewPage?: PublicReviewPage;
  simulateUploadError?: boolean;
  onExpired?: () => void;
  onReviewPageChange?: (page: PublicReviewPage) => void;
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
    averageRating: Math.round((sum / reviews.length) * 100) / 100,
  };
}

function inferMimeFromFile(file: File): string {
  if (file.type) return file.type.toLowerCase();
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  return '';
}

export function DiscoveryReviewsSection({
  recordId,
  recordName,
  useLiveApi = false,
  autoLoad = true,
  initialReviewPage,
  simulateUploadError = false,
  onExpired,
  onReviewPageChange,
}: Props) {
  const { language } = useI18n();
  const [reviewPage, setReviewPage] = useState<PublicReviewPage>(
    () =>
      initialReviewPage ??
      (useLiveApi ? { reviews: [], count: 0, averageRating: null } : fixturePublicReviews),
  );

  const [loadingReviews, setLoadingReviews] = useState(useLiveApi && autoLoad);
  const [reviewsLoaded, setReviewsLoaded] = useState(!useLiveApi || Boolean(initialReviewPage));
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    onReviewPageChange?.(reviewPage);
  }, [reviewPage, onReviewPageChange]);

  async function loadReviewsNow() {
    if (!useLiveApi) return;
    setLoadingReviews(true);
    setLoadError('');
    try {
      const page = await reviewsApi.listReviews(recordId);
      if (Array.isArray(page?.reviews)) {
        setReviewPage(page);
        setReviewsLoaded(true);
        setLoadError('');
      } else {
        setLoadError(t(language, reviewTranslations.loadReviewsError));
      }
    } catch {
      setLoadError(t(language, reviewTranslations.loadReviewsError));
    } finally {
      setLoadingReviews(false);
    }
  }

  useEffect(() => {
    if (!useLiveApi || !autoLoad) return;
    let active = true;
    setLoadingReviews(true);
    setLoadError('');

    void reviewsApi
      .listReviews(recordId)
      .then((page) => {
        if (!active) return;
        if (Array.isArray(page?.reviews)) {
          setReviewPage(page);
          setReviewsLoaded(true);
          setLoadError('');
        } else {
          setLoadError(t(language, reviewTranslations.loadReviewsError));
        }
      })
      .catch(() => {
        if (!active) return;
        setLoadError(t(language, reviewTranslations.loadReviewsError));
      })
      .finally(() => {
        if (!active) return;
        setLoadingReviews(false);
      });
    return () => {
      active = false;
    };
  }, [useLiveApi, autoLoad, recordId, language]);

  // Optional review form state
  const [formOpen, setFormOpen] = useState(false);
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [content, setContent] = useState('');
  const [evidenceKind, setEvidenceKind] = useState<EvidenceKind>('PHOTO');
  const [evidenceId, setEvidenceId] = useState<string | null>(null);
  const [evidenceFileName, setEvidenceFileName] = useState('');
  const [uploadedEvidenceKind, setUploadedEvidenceKind] = useState<EvidenceKind | null>(null);
  const [uploadedEvidenceMime, setUploadedEvidenceMime] = useState('');
  const [makeEvidencePublic, setMakeEvidencePublic] = useState(false);
  const canMakeEvidencePublic =
    uploadedEvidenceKind === 'PHOTO' && ALLOWED_IMAGE_TYPES.includes(uploadedEvidenceMime);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState('');
  const [submitError, setSubmitError] = useState('');

  // Preserve the exact Idempotency-Key when retrying the same submission payload.
  const idempotencyAttemptRef = useRef<{ signature: string; key: string } | null>(null);

  function getOrCreateSubmissionKey(signature: string): string {
    if (idempotencyAttemptRef.current?.signature === signature) {
      return idempotencyAttemptRef.current.key;
    }
    const nextKey = createIdempotencyKey();
    idempotencyAttemptRef.current = { signature, key: nextKey };
    return nextKey;
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    setUploadError('');
    if (!file) return;

    if (file.size === 0) {
      setEvidenceId(null);
      setEvidenceFileName('');
      setUploadError(t(language, reviewTranslations.emptyFileError));
      return;
    }

    const detectedMime = inferMimeFromFile(file);
    if (!ALLOWED_EVIDENCE_TYPES.includes(detectedMime)) {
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

    const effectiveKind: EvidenceKind =
      detectedMime === 'application/pdf' ? 'RECEIPT' : evidenceKind;
    if (effectiveKind !== evidenceKind) {
      setEvidenceKind(effectiveKind);
    }

    setUploadingEvidence(true);
    try {
      if (simulateUploadError) {
        throw new Error(t(language, reviewTranslations.simulatedUploadError));
      }
      const uploaded = useLiveApi
        ? await reviewsApi.uploadEvidence(recordId, file, effectiveKind)
        : {
            evidenceId: `ev-${Date.now()}`,
            uploadStatus: 'COMPLETE' as const,
            fileName: file.name,
          };
      setEvidenceId(uploaded.evidenceId);
      setEvidenceFileName(uploaded.fileName ?? file.name);
      setUploadedEvidenceKind(effectiveKind);
      setUploadedEvidenceMime(detectedMime);
      setMakeEvidencePublic(false);
    } catch (error) {
      if (error instanceof ApiFailure && error.status === 401) {
        onExpired?.();
        return;
      }
      setEvidenceId(null);
      setEvidenceFileName('');
      setUploadedEvidenceKind(null);
      setUploadedEvidenceMime('');
      setMakeEvidencePublic(false);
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
    if (!trimmed) {
      setSubmitError(t(language, reviewTranslations.emptyContentError));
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
        ...(evidenceId && canMakeEvidencePublic && makeEvidencePublic
          ? { publicEvidenceIds: [evidenceId] }
          : {}),
      };
      const signature = JSON.stringify({
        recordId,
        rating: payload.rating,
        content: payload.content,
        evidenceIds: payload.evidenceIds ?? [],
        publicEvidenceIds: payload.publicEvidenceIds ?? [],
      });
      const idempotencyKey = getOrCreateSubmissionKey(signature);

      if (useLiveApi) {
        const result = await reviewsApi.submitReview(recordId, payload, idempotencyKey);
        const publicationState = result.publicationState ?? 'SUBMITTED';

        // Refresh eligible public review list and aggregate from server policy.
        try {
          const latestPage = await reviewsApi.listReviews(recordId);
          setReviewPage(latestPage);
          setReviewsLoaded(true);
          setLoadError('');
        } catch {
          if (publicationState === 'PUBLISHED') {
            const sanitizedPublic: PublicReview = {
              id: result.reviewId,
              rating,
              content: trimmed,
              submittedAt: new Date().toISOString(),
            };
            setReviewPage((prev) =>
              prev.reviews.some((r) => r.id === sanitizedPublic.id)
                ? prev
                : recalculateReviewStats([sanitizedPublic, ...prev.reviews]),
            );
            setReviewsLoaded(true);
          }
        }

        idempotencyAttemptRef.current = null;
        setContent('');
        setRating(5);
        setHoverRating(null);
        setEvidenceId(null);
        setEvidenceFileName('');
        setUploadedEvidenceKind(null);
        setUploadedEvidenceMime('');
        setMakeEvidencePublic(false);
        setUploadError('');
        setFormOpen(false);
        setSubmitStatus(
          tx(
            language,
            `${reviewTranslations.submitSuccess.en} Submission: ${result.submissionStatus} · Publication state: ${publicationState}.`,
            `${reviewTranslations.submitSuccess.vi} Trạng thái gửi: ${result.submissionStatus} · Trạng thái xuất bản: ${publicationState}.`,
          ),
        );
      } else {
        const sanitizedPublic: PublicReview = {
          id: `rev-${Date.now()}`,
          rating,
          content: trimmed,
          submittedAt: new Date().toISOString(),
        };
        idempotencyAttemptRef.current = null;
        setReviewPage((prev) => recalculateReviewStats([sanitizedPublic, ...prev.reviews]));
        setContent('');
        setRating(5);
        setHoverRating(null);
        setEvidenceId(null);
        setEvidenceFileName('');
        setUploadedEvidenceKind(null);
        setUploadedEvidenceMime('');
        setMakeEvidencePublic(false);
        setUploadError('');
        setFormOpen(false);
        setSubmitStatus(t(language, reviewTranslations.submitSuccess));
      }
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

  return (
    <section
      className="rev-section"
      aria-label={tx(language, `Reviews for ${recordName}`, `Đánh giá cho ${recordName}`)}
    >
      <div className="rev-header">
        <div>
          <h3>{t(language, reviewTranslations.heading)}</h3>
          <p className="rev-rating-headline">
            {!reviewsLoaded && !loadError ? (
              <span>
                {loadingReviews
                  ? t(language, reviewTranslations.loadingReviews)
                  : tx(language, 'Reviews not loaded yet', 'Chưa tải đánh giá')}
              </span>
            ) : loadError ? (
              <span>{tx(language, 'Ratings unavailable', 'Chưa thể tải điểm đánh giá')}</span>
            ) : reviewPage.count > 0 && reviewPage.averageRating !== null ? (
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
            <span id={`rev-rating-label-${recordId}`} className="rev-field-label">
              {t(language, reviewTranslations.ratingLabel)}
            </span>
            <div
              className="rev-star-picker"
              role="radiogroup"
              aria-labelledby={`rev-rating-label-${recordId}`}
              onMouseLeave={() => setHoverRating(null)}
            >
              {[1, 2, 3, 4, 5].map((stars) => {
                const activeStars = hoverRating ?? rating;
                const filled = stars <= activeStars;
                const unitLabel =
                  language === 'en' && stars === 1
                    ? 'star'
                    : t(language, reviewTranslations.starsUnit);
                return (
                  <button
                    key={stars}
                    type="button"
                    role="radio"
                    aria-checked={rating === stars}
                    aria-label={`${stars} ${unitLabel}`}
                    className={`rev-star-btn ${filled ? 'is-filled' : ''}`}
                    disabled={submitting}
                    onMouseEnter={() => setHoverRating(stars)}
                    onClick={() => setRating(stars)}
                  >
                    {filled ? '★' : '☆'}
                  </button>
                );
              })}
              <span className="rev-star-value">
                {rating}/5
              </span>
            </div>
          </div>

          <label>
            {t(language, reviewTranslations.contentLabel)}
            <textarea
              rows={3}
              maxLength={2000}
              value={content}
              placeholder={t(language, reviewTranslations.contentPlaceholder)}
              disabled={submitting}
              onChange={(event) => setContent(event.target.value)}
            />
          </label>

          <div className="rev-upload-box">
            <div className="rev-form-row">
              <label htmlFor={`rev-evidence-kind-${recordId}`}>
                {t(language, reviewTranslations.evidenceKindLabel)}
              </label>
              <select
                id={`rev-evidence-kind-${recordId}`}
                value={evidenceKind}
                disabled={submitting || uploadingEvidence}
                onChange={(event) => setEvidenceKind(event.target.value as EvidenceKind)}
              >
                <option value="PHOTO">{t(language, reviewTranslations.evidenceKindPhoto)}</option>
                <option value="RECEIPT">
                  {t(language, reviewTranslations.evidenceKindReceipt)}
                </option>
              </select>
            </div>

            <label htmlFor={`rev-evidence-${recordId}`}>
              {t(language, reviewTranslations.evidenceLabel)}
            </label>
            <input
              id={`rev-evidence-${recordId}`}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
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
              <div className="rev-upload-ok-wrap">
                <p className="rev-upload-ok" role="status">
                  {t(language, reviewTranslations.attachedPrefix)} {evidenceFileName}
                  <button
                    type="button"
                    className="rev-text-btn"
                    onClick={() => {
                      setEvidenceId(null);
                      setEvidenceFileName('');
                      setUploadedEvidenceKind(null);
                      setUploadedEvidenceMime('');
                      setMakeEvidencePublic(false);
                    }}
                  >
                    {t(language, reviewTranslations.removeFile)}
                  </button>
                </p>
                {canMakeEvidencePublic ? (
                  <>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={makeEvidencePublic}
                      className={`rev-public-consent-btn ${makeEvidencePublic ? 'is-active' : ''}`}
                      disabled={submitting}
                      onClick={() => setMakeEvidencePublic((prev) => !prev)}
                    >
                      <span className="rev-consent-check" aria-hidden="true">
                        {makeEvidencePublic ? '✓' : ''}
                      </span>
                      <span>{t(language, reviewTranslations.publicConsentLabel)}</span>
                    </button>
                    <small className="rev-muted">
                      {t(language, reviewTranslations.publicConsentNote)}
                    </small>
                  </>
                ) : (
                  <small className="rev-muted">
                    {t(language, reviewTranslations.receiptAlwaysPrivateNote)}
                  </small>
                )}
              </div>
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

      {/* Public review list */}
      <div className="rev-list-block">
        <h4>
          {reviewsLoaded
            ? tx(
                language,
                `Public reviews (${reviewPage.count})`,
                `Danh sách đánh giá công khai (${reviewPage.count})`,
              )
            : tx(language, 'Public reviews', 'Danh sách đánh giá công khai')}
        </h4>
        {loadingReviews ? (
          <p className="rev-state-note" role="status">
            {t(language, reviewTranslations.loadingReviews)}
          </p>
        ) : loadError ? (
          <div className="rev-error-row">
            <p className="rev-error" role="alert">
              {loadError}
            </p>
            <button
              type="button"
              className="rev-secondary-btn"
              onClick={() => void loadReviewsNow()}
            >
              {tx(language, 'Retry', 'Thử lại')}
            </button>
          </div>
        ) : !reviewsLoaded ? (
          <button
            type="button"
            className="rev-secondary-btn"
            onClick={() => void loadReviewsNow()}
          >
            {tx(language, 'Load reviews', 'Tải đánh giá')}
          </button>
        ) : reviewPage.reviews.length === 0 ? (
          <p className="rev-state-note">{t(language, reviewTranslations.emptyReviewsList)}</p>
        ) : (
          <ul className="rev-list">
            {reviewPage.reviews.map((review) => (
              <li
                key={review.id}
                id={`public-review-${recordId}-${review.id}`}
                tabIndex={-1}
                className="rev-item"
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
                {review.attachments && review.attachments.length > 0 && (
                  <div className="rev-public-attachments">
                    {review.attachments
                      .filter(
                        (att) => att.kind === 'PHOTO' && att.contentType.startsWith('image/'),
                      )
                      .map((att) => (
                        <a
                          key={att.id}
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rev-public-attachment-link"
                        >
                          <img
                            src={att.url}
                            alt={t(language, reviewTranslations.publicAttachmentAlt)}
                            className="rev-public-attachment-img"
                            loading="lazy"
                          />
                        </a>
                      ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
