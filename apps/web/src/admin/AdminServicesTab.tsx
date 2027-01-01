import { formatVnd, isSafeHttpsPhotoUrl } from './api';
import type { ApprovalAction, ServiceQueueFilterStatus, ServiceVisibility } from './api';
import type { ModerationAction, ModerationListing } from '../moderation/api';

function isParentProfileUnapproved(listing: ModerationListing): boolean {
  if (listing.parentApproved === false) return true;
  return (
    listing.providerProfileStatus !== undefined && listing.providerProfileStatus !== 'APPROVED'
  );
}

function canModerateListing(listing: ModerationListing): boolean {
  return listing.status === 'APPROVED' && !isParentProfileUnapproved(listing);
}

type Props = {
  services: ModerationListing[];
  total: number;
  page: number;
  pageSize: number;
  statusFilter: ServiceQueueFilterStatus | '';
  visibilityFilter: ServiceVisibility | '';
  loading: boolean;
  error: string;
  reasons: Record<string, string>;
  busyKey: string | null;
  maxReasonLength: number;
  statusLabel: (status: string) => string;
  onStatusFilterChange: (next: ServiceQueueFilterStatus | '') => void;
  onVisibilityFilterChange: (next: ServiceVisibility | '') => void;
  onPageChange: (next: number) => void;
  onRetry: () => void;
  onReasonChange: (key: string, value: string) => void;
  onDecide: (listing: ModerationListing, action: ApprovalAction) => void;
  onModerate: (listing: ModerationListing, action: ModerationAction) => void;
};

export function AdminServicesTab({
  services,
  total,
  page,
  pageSize,
  statusFilter,
  visibilityFilter,
  loading,
  error,
  reasons,
  busyKey,
  maxReasonLength,
  statusLabel,
  onStatusFilterChange,
  onVisibilityFilterChange,
  onPageChange,
  onRetry,
  onReasonChange,
  onDecide,
  onModerate,
}: Props) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const anyBusy = busyKey !== null;

  return (
    <section className="admin-card" role="tabpanel" aria-label="Service Listings">
      <div className="admin-card-toolbar">
        <h2>Service Listings</h2>
        <div className="admin-filter-group">
          <label className="admin-filter-control">
            Status
            <select
              value={statusFilter}
              onChange={(event) =>
                onStatusFilterChange(event.target.value as ServiceQueueFilterStatus | '')
              }
            >
              <option value="">All</option>
              <option value="PENDING">Pending review</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </label>
          <label className="admin-filter-control">
            Visibility
            <select
              value={visibilityFilter}
              onChange={(event) =>
                onVisibilityFilterChange(event.target.value as ServiceVisibility | '')
              }
            >
              <option value="">All</option>
              <option value="VISIBLE">Visible</option>
              <option value="HIDDEN">Hidden</option>
            </select>
          </label>
        </div>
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
        <p role="status">Loading service listings…</p>
      ) : services.length === 0 ? (
        <p className="admin-empty">No service listings match the current filter.</p>
      ) : (
        <ul className="admin-list">
          {services.map((listing) => {
            const key = `service:${listing.id}`;
            const busy = busyKey === key;
            const safePhotos = (listing.photoUrls ?? []).filter(isSafeHttpsPhotoUrl);
            const parentUnapproved = isParentProfileUnapproved(listing);
            const isPending = listing.status === 'PENDING';
            const moderatable = canModerateListing(listing);

            return (
              <li key={listing.id} className="admin-item">
                <div className="admin-item-top">
                  <div>
                    <strong>{listing.name}</strong>
                    <p className="admin-item-meta">
                      {listing.kind === 'RESTAURANT' ? 'Restaurant' : 'Hotel'} · {listing.region} ·{' '}
                      {listing.address}
                    </p>
                  </div>
                  <div className="admin-badges">
                    <span className={`admin-badge admin-badge--${listing.status.toLowerCase()}`}>
                      {statusLabel(listing.status)}
                    </span>
                    <span
                      className={`admin-badge admin-badge--${listing.visibility.toLowerCase()}`}
                    >
                      {listing.visibility === 'HIDDEN' ? 'Hidden' : 'Visible'}
                    </span>
                  </div>
                </div>

                <p className="admin-item-content">{listing.description}</p>

                <div className="admin-details-box">
                  {listing.kind === 'RESTAURANT' &&
                    listing.menuItems &&
                    listing.menuItems.length > 0 && (
                      <span>
                        <strong>Menu:</strong>{' '}
                        {listing.menuItems
                          .map((m) => `${m.name} (${formatVnd(m.priceVnd)})`)
                          .join(', ')}
                      </span>
                    )}
                  {listing.kind === 'HOTEL' && listing.indicativeNightlyPriceVnd !== undefined && (
                    <span>
                      <strong>Indicative rate:</strong>{' '}
                      {formatVnd(listing.indicativeNightlyPriceVnd)} / night
                    </span>
                  )}
                  {(listing.websiteUrl || listing.phone) && (
                    <span>
                      <strong>Contact:</strong>{' '}
                      {[listing.phone, listing.websiteUrl].filter(Boolean).join(' · ')}
                    </span>
                  )}
                  {listing.lastDecisionReason && (
                    <span>
                      <strong>Last note:</strong> {listing.lastDecisionReason}
                    </span>
                  )}
                  {safePhotos.length > 0 && (
                    <div className="admin-photos">
                      {safePhotos.map((url) => (
                        <img key={url} src={url} alt={listing.name} />
                      ))}
                    </div>
                  )}
                </div>

                {isPending && parentUnapproved && (
                  <p className="admin-notice">
                    Parent business profile is {listing.providerProfileStatus ?? 'not approved'}.
                    Approve the business profile first before approving this listing.
                  </p>
                )}

                {isPending && listing.visibility === 'HIDDEN' && (
                  <p className="admin-notice">
                    This listing is currently hidden. Approving updates its content while keeping it
                    hidden until you restore it.
                  </p>
                )}

                {isPending ? (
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
                        disabled={anyBusy || parentUnapproved}
                        onClick={() => onDecide(listing, 'APPROVE')}
                      >
                        {busy ? 'Saving…' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        className="admin-btn-danger"
                        disabled={anyBusy}
                        onClick={() => onDecide(listing, 'REJECT')}
                      >
                        {busy ? 'Saving…' : 'Reject'}
                      </button>
                    </div>
                  </>
                ) : moderatable ? (
                  <>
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
                      {listing.visibility === 'VISIBLE' ? (
                        <button
                          type="button"
                          className="admin-btn-danger"
                          disabled={anyBusy}
                          onClick={() => onModerate(listing, 'HIDE')}
                        >
                          {busy ? 'Saving…' : 'Hide listing'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="admin-btn-primary"
                          disabled={anyBusy}
                          onClick={() => onModerate(listing, 'RESTORE')}
                        >
                          {busy ? 'Saving…' : 'Restore listing'}
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="admin-item-meta">
                    {listing.status === 'ARCHIVED'
                      ? 'Archived listings cannot be approved, hidden, or restored.'
                      : parentUnapproved
                        ? 'Approve the parent business profile before moderating this listing.'
                        : 'Waiting for provider resubmission.'}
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
