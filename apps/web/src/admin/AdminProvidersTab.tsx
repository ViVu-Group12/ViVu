import { isSafeHttpsPhotoUrl } from './api';
import type { AdminProviderProfile, ApprovalAction, ProviderQueueFilterStatus } from './api';

type Props = {
  providers: AdminProviderProfile[];
  total: number;
  page: number;
  pageSize: number;
  statusFilter: ProviderQueueFilterStatus | '';
  loading: boolean;
  error: string;
  reasons: Record<string, string>;
  busyKey: string | null;
  maxReasonLength: number;
  statusLabel: (status: string) => string;
  onStatusFilterChange: (next: ProviderQueueFilterStatus | '') => void;
  onPageChange: (next: number) => void;
  onRetry: () => void;
  onReasonChange: (key: string, value: string) => void;
  onDecide: (profile: AdminProviderProfile, action: ApprovalAction) => void;
};

export function AdminProvidersTab({
  providers,
  total,
  page,
  pageSize,
  statusFilter,
  loading,
  error,
  reasons,
  busyKey,
  maxReasonLength,
  statusLabel,
  onStatusFilterChange,
  onPageChange,
  onRetry,
  onReasonChange,
  onDecide,
}: Props) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const anyBusy = busyKey !== null;

  return (
    <section className="admin-card" role="tabpanel" aria-label="Provider Applications">
      <div className="admin-card-toolbar">
        <h2>Provider Applications</h2>
        <label className="admin-filter-control">
          Status
          <select
            value={statusFilter}
            onChange={(event) =>
              onStatusFilterChange(event.target.value as ProviderQueueFilterStatus | '')
            }
          >
            <option value="">All</option>
            <option value="PENDING">Pending review</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </label>
      </div>

      {error && (
        <div className="admin-error" role="alert">
          {error}{' '}
          <button type="button" className="admin-btn-secondary" onClick={onRetry}>
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <p role="status">Loading provider applications…</p>
      ) : providers.length === 0 ? (
        <p className="admin-empty">No provider applications match the current filter.</p>
      ) : (
        <ul className="admin-list">
          {providers.map((profile) => {
            const key = `provider:${profile.id}`;
            const busy = busyKey === key;
            const safePhotos = (profile.photoUrls ?? []).filter(isSafeHttpsPhotoUrl);
            return (
              <li key={profile.id} className="admin-item">
                <div className="admin-item-top">
                  <div>
                    <strong>{profile.businessName}</strong>
                    <p className="admin-item-meta">{profile.address}</p>
                  </div>
                  <div className="admin-badges">
                    <span className={`admin-badge admin-badge--${profile.status.toLowerCase()}`}>
                      {statusLabel(profile.status)}
                    </span>
                  </div>
                </div>

                <div className="admin-details-box">
                  <span>
                    <strong>Contact:</strong> {profile.contactEmail}
                    {profile.phone ? ` · ${profile.phone}` : ''}
                    {profile.websiteUrl ? ` · ${profile.websiteUrl}` : ''}
                  </span>
                  {profile.lastDecisionReason && (
                    <span>
                      <strong>Last note:</strong> {profile.lastDecisionReason}
                    </span>
                  )}
                  {safePhotos.length > 0 && (
                    <div className="admin-photos">
                      {safePhotos.map((url) => (
                        <img key={url} src={url} alt={profile.businessName} />
                      ))}
                    </div>
                  )}
                </div>

                {profile.status === 'PENDING' ? (
                  <>
                    <label className="admin-reason-field">
                      Feedback note (optional for Approve, required for Reject)
                      <input
                        type="text"
                        maxLength={maxReasonLength}
                        placeholder="Share feedback or a reason for rejecting…"
                        value={reasons[key] ?? ''}
                        disabled={anyBusy}
                        onChange={(event) => onReasonChange(key, event.target.value)}
                      />
                    </label>
                    <div className="admin-actions">
                      <button
                        type="button"
                        className="admin-btn-primary"
                        disabled={anyBusy}
                        onClick={() => onDecide(profile, 'APPROVE')}
                      >
                        {busy ? 'Saving…' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        className="admin-btn-danger"
                        disabled={anyBusy}
                        onClick={() => onDecide(profile, 'REJECT')}
                      >
                        {busy ? 'Saving…' : 'Reject'}
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="admin-item-meta">
                    Only pending applications can be approved or rejected.
                  </p>
                )}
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
