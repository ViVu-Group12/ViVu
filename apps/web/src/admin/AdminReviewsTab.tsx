import type { ModerationAction, ModerationReview, ModerationVisibility } from '../moderation/api';

type Props = {
  reviews: ModerationReview[];
  total: number;
  page: number;
  pageSize: number;
  statusFilter: ModerationVisibility | '';
  loading: boolean;
  error: string;
  reasons: Record<string, string>;
  busyKey: string | null;
  maxReasonLength: number;
  onStatusFilterChange: (next: ModerationVisibility | '') => void;
  onPageChange: (next: number) => void;
  onRetry: () => void;
  onReasonChange: (key: string, value: string) => void;
  onModerate: (review: ModerationReview, action: ModerationAction) => void;
};

export function AdminReviewsTab({
  reviews,
  total,
  page,
  pageSize,
  statusFilter,
  loading,
  error,
  reasons,
  busyKey,
  maxReasonLength,
  onStatusFilterChange,
  onPageChange,
  onRetry,
  onReasonChange,
  onModerate,
}: Props) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const anyBusy = busyKey !== null;

  return (
    <section className="admin-card" role="tabpanel" aria-label="Review Moderation">
      <div className="admin-card-toolbar">
        <h2>Review Moderation</h2>
        <label className="admin-filter-control">
          Visibility
          <select
            value={statusFilter}
            onChange={(event) =>
              onStatusFilterChange(event.target.value as ModerationVisibility | '')
            }
          >
            <option value="">All</option>
            <option value="VISIBLE">Visible</option>
            <option value="HIDDEN">Hidden</option>
          </select>
        </label>
      </div>

      <p className="admin-item-meta">
        Public review content only. Private attachments stay excluded, and hiding or restoring a
        review refreshes public ratings and AI summaries.
      </p>

      {error && (
        <div className="admin-error" role="alert">
          {error}{' '}
          <button type="button" className="admin-btn-secondary" onClick={onRetry}>
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <p role="status">Loading public reviews…</p>
      ) : reviews.length === 0 ? (
        <p className="admin-empty">No reviews match the current filter.</p>
      ) : (
        <ul className="admin-list">
          {reviews.map((review) => {
            const key = `review:${review.id}`;
            const busy = busyKey === key;
            return (
              <li key={review.id} className="admin-item">
                <div className="admin-item-top">
                  <div>
                    <strong>{review.rating} / 5 stars</strong>
                    <p className="admin-item-meta">Place record: {review.recordId}</p>
                  </div>
                  <div className="admin-badges">
                    <span className={`admin-badge admin-badge--${review.visibility.toLowerCase()}`}>
                      {review.visibility === 'HIDDEN' ? 'Hidden' : 'Visible'}
                    </span>
                  </div>
                </div>

                <p className="admin-item-content">{review.content}</p>

                <label className="admin-reason-field">
                  Moderation reason (required)
                  <input
                    type="text"
                    maxLength={maxReasonLength}
                    placeholder="Enter a clear reason for hiding or restoring…"
                    value={reasons[key] ?? ''}
                    disabled={anyBusy}
                    onChange={(event) => onReasonChange(key, event.target.value)}
                  />
                </label>

                <div className="admin-actions">
                  {review.visibility === 'VISIBLE' ? (
                    <button
                      type="button"
                      className="admin-btn-danger"
                      disabled={anyBusy}
                      onClick={() => onModerate(review, 'HIDE')}
                    >
                      {busy ? 'Saving…' : 'Hide review'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="admin-btn-primary"
                      disabled={anyBusy}
                      onClick={() => onModerate(review, 'RESTORE')}
                    >
                      {busy ? 'Saving…' : 'Restore review'}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {total > pageSize && (
        <div className="admin-pagination">
          <button
            type="button"
            className="admin-btn-secondary"
            disabled={page <= 1 || loading}
            onClick={() => onPageChange(Math.max(1, page - 1))}
          >
            Previous
          </button>
          <span>
            Page {page} of {totalPages} · {total} total
          </span>
          <button
            type="button"
            className="admin-btn-secondary"
            disabled={page >= totalPages || loading}
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}
