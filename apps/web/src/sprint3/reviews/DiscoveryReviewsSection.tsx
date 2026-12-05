import { useState } from 'react';
import { ApiFailure } from '../../api';
import { reviewsApi } from '../api';
import { fixturePublicReviews, fixtureReviewSummary } from '../fixtures';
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

function formatShortDate(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('vi-VN');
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

function polarityLabel(polarity: ReviewClaim['polarity']): string {
  if (polarity === 'POSITIVE') return 'Tích cực';
  if (polarity === 'NEGATIVE') return 'Cần lưu ý';
  return 'Đa chiều';
}

export function DiscoveryReviewsSection({
  recordId,
  recordName,
  useLiveApi = false,
  initialReviewPage = fixturePublicReviews,
  initialSummary = fixtureReviewSummary,
  simulateUploadError = false,
  onExpired,
}: Props) {
  const [reviewPage, setReviewPage] = useState<PublicReviewPage>(initialReviewPage);
  const [summary] = useState<ReviewSummary>({ ...initialSummary, recordId });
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
      setUploadError(
        'Định dạng tệp không được hỗ trợ (chỉ nhận JPG, PNG, WebP hoặc PDF). Bạn vẫn có thể gửi đánh giá mà không cần đính kèm.',
      );
      return;
    }
    if (file.size > MAX_EVIDENCE_BYTES) {
      setEvidenceId(null);
      setEvidenceFileName('');
      setUploadError(
        'Tệp vượt quá giới hạn 5 MB. Bạn vẫn có thể gửi đánh giá hợp lệ mà không cần tệp đính kèm.',
      );
      return;
    }

    setUploadingEvidence(true);
    try {
      if (simulateUploadError) {
        throw new Error(
          'Tải tệp minh chứng thất bại tạm thời. Bạn vẫn có thể gửi đánh giá văn bản và số sao bình thường.',
        );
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
          : 'Không thể tải tệp minh chứng. Bạn vẫn có thể gửi đánh giá không đính kèm.',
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
      setSubmitError('Vui lòng nhập nội dung đánh giá ít nhất 10 ký tự.');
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
      setSubmitStatus('Đã ghi nhận đánh giá của bạn cho địa điểm này.');
    } catch (error) {
      if (error instanceof ApiFailure && error.status === 401) {
        onExpired?.();
        return;
      }
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Không thể gửi đánh giá lúc này. Nội dung bạn viết vẫn được giữ lại.',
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
                  {polarityLabel(claim.polarity)}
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
                        Xem dẫn chứng #{ref.reviewId}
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
                        Xem dẫn chứng #{id}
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
    <section className="rev-section" aria-label={`Đánh giá và tóm tắt cho ${recordName}`}>
      <div className="rev-header">
        <div>
          <h3>Đánh giá công khai &amp; Tóm tắt</h3>
          <p className="rev-rating-headline">
            {reviewPage.count > 0 && reviewPage.averageRating !== null ? (
              <>
                <strong>★ {reviewPage.averageRating.toFixed(1)}</strong> · {reviewPage.count} đánh
                giá công khai
              </>
            ) : (
              <span>Chưa có đánh giá công khai (0 đánh giá)</span>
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
          {formOpen ? 'Đóng biểu mẫu' : '+ Viết đánh giá (tùy chọn)'}
        </button>
      </div>

      <p className="rev-muted">
        Việc gửi đánh giá là hoàn toàn tùy chọn — bạn không cần đánh giá hay đính kèm hóa đơn để
        tiếp tục khám phá và lập lịch trình.
      </p>

      {submitStatus && (
        <p className="rev-status" role="status">
          {submitStatus}
        </p>
      )}

      {formOpen && (
        <form
          className="rev-form"
          aria-label="Gửi đánh giá tùy chọn"
          onSubmit={(event) => void handleSubmitReview(event)}
        >
          <div className="rev-form-row">
            <label htmlFor={`rev-rating-${recordId}`}>Mức đánh giá (1–5 sao)</label>
            <select
              id={`rev-rating-${recordId}`}
              value={rating}
              disabled={submitting}
              onChange={(event) => setRating(Number(event.target.value))}
            >
              {[5, 4, 3, 2, 1].map((stars) => (
                <option key={stars} value={stars}>
                  {stars} sao
                </option>
              ))}
            </select>
          </div>

          <label>
            Nội dung trải nghiệm
            <textarea
              rows={3}
              value={content}
              placeholder="Chia sẻ trải nghiệm thực tế (không yêu cầu đặt chỗ hay hóa đơn)…"
              disabled={submitting}
              onChange={(event) => setContent(event.target.value)}
            />
          </label>

          <div className="rev-upload-box">
            <label htmlFor={`rev-evidence-${recordId}`}>
              Tệp minh chứng riêng tư (không bắt buộc — JPG, PNG, WebP, PDF tối đa 5 MB)
            </label>
            <input
              id={`rev-evidence-${recordId}`}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              disabled={submitting || uploadingEvidence}
              onChange={(event) => void handleFileChange(event)}
            />
            <small className="rev-muted">
              Tệp minh chứng được lưu riêng tư, không hiển thị công khai, không đưa vào tóm tắt AI
              và không tạo huy hiệu xác thực.
            </small>
            {uploadingEvidence && <p role="status">Đang tải tệp minh chứng…</p>}
            {evidenceFileName && !uploadError && (
              <p className="rev-upload-ok" role="status">
                Đã đính kèm tệp riêng tư: {evidenceFileName}
                <button
                  type="button"
                  className="rev-text-btn"
                  onClick={() => {
                    setEvidenceId(null);
                    setEvidenceFileName('');
                  }}
                >
                  Gỡ tệp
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
              {submitting ? 'Đang gửi…' : 'Gửi đánh giá'}
            </button>
            <button
              type="button"
              className="rev-secondary-btn"
              disabled={submitting}
              onClick={() => setFormOpen(false)}
            >
              Bỏ qua
            </button>
          </div>
        </form>
      )}

      {/* Evidence-linked review summary */}
      <div className="rev-summary-card" aria-label="Tóm tắt đánh giá có dẫn chứng">
        <div className="rev-summary-header">
          <h4>Tóm tắt đánh giá có dẫn chứng</h4>
          {summary.status === 'AVAILABLE' && (
            <small className="rev-muted">
              {summary.coverageDescription}
              {summary.generatedAt ? ` · Cập nhật ${formatShortDate(summary.generatedAt)}` : ''}
            </small>
          )}
        </div>

        {summary.status === 'NO_REVIEWS' && (
          <p className="rev-state-note" role="status">
            Chưa có đủ đánh giá công khai để tạo bản tóm tắt cho địa điểm này.
          </p>
        )}

        {summary.status === 'UNAVAILABLE' && (
          <p className="rev-state-note" role="status">
            Bản tóm tắt tạm thời chưa khả dụng. Bạn vẫn có thể xem toàn bộ đánh giá công khai bên
            dưới.
          </p>
        )}

        {summary.status === 'AVAILABLE' && (
          <div className="rev-summary-body">
            {renderClaimList(summary.overview, 'Tổng quan')}
            {renderClaimList(summary.pros, 'Điểm cộng phổ biến')}
            {renderClaimList(summary.cons, 'Điểm trừ thường gặp')}
            {renderClaimList(summary.notableDetails, 'Chi tiết đáng chú ý')}
          </div>
        )}
      </div>

      {/* Public review list */}
      <div className="rev-list-block">
        <h4>Danh sách đánh giá công khai ({reviewPage.count})</h4>
        {reviewPage.reviews.length === 0 ? (
          <p className="rev-state-note">
            Chưa có đánh giá công khai nào. Hãy là người đầu tiên chia sẻ trải nghiệm (tùy chọn).
          </p>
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
                    {review.submittedAt ? ` · ${formatShortDate(review.submittedAt)}` : ''}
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
