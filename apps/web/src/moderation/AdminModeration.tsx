import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiFailure } from '../api';
import { formatVnd, moderationApi } from './api';
import type {
  ListingQueueFilterStatus,
  ModerationAction,
  ModerationDecisionAudit,
  ModerationListing,
  ModerationReview,
  ModerationVisibility,
} from './api';
import './moderation.css';

type QueueTab = 'services' | 'reviews' | 'history';
type TargetNamespace = 'listing' | 'review';

const PAGE_SIZE = 20;
const MAX_REASON_LENGTH = 1000;

const copy = {
  title: 'Admin Content Moderation',
  subtitle:
    'Hide or restore eligible listings and reviews. Decision history shows changes made in this session.',
  refresh: 'Refresh queues',
  refreshing: 'Refreshing…',
  deniedTitle: 'Administrator access required',
  deniedBody:
    'Only administrators can view moderation queues or hide and restore listings and reviews. Non-admin API requests are also rejected by the server (403).',
  kpiListings: 'Listings in queue',
  kpiReviews: 'Reviews in queue',
  kpiHiddenListings: 'Hidden listings (page)',
  kpiHiddenReviews: 'Hidden reviews (page)',
  tabServices: 'Service listings',
  tabReviews: 'Public reviews',
  tabHistory: 'Decision history',
  filterStatus: 'Filter status',
  filterVisibility: 'Visibility',
  allStatuses: 'All',
  visibilityVisible: 'Visible',
  visibilityHidden: 'Hidden',
  loadingListings: 'Loading service listings…',
  loadingReviews: 'Loading public reviews…',
  emptyListings: 'No service listings match the current filter.',
  emptyReviews: 'No reviews match the current filter.',
  retry: 'Try again',
  details: 'Details',
  hideDetails: 'Hide details',
  reasonLabel: 'Moderation reason (required)',
  reasonPlaceholder: 'Enter a clear reason for hiding or restoring…',
  reasonTooLong: 'Use at most ' + MAX_REASON_LENGTH + ' characters for the moderation reason.',
  reasonRequired: 'A non-blank moderation reason is required for Hide and Restore actions.',
  hideListing: 'Hide listing',
  restoreListing: 'Restore listing',
  hideReview: 'Hide review',
  restoreReview: 'Restore review',
  saving: 'Submitting…',
  archivedNote: 'Archived listings cannot be hidden or restored.',
  parentUnapprovedNote:
    'Cannot hide or restore this listing while its parent provider profile is not approved.',
  ineligibleListingNote:
    'Only approved, non-archived listings with an approved provider profile are eligible for moderation hide/restore.',
  reviewPrivacyNote:
    'Public review content only. Private supporting evidence is excluded from Admin moderation. Hiding or restoring advances the review-set version so public ratings and summaries stay consistent.',
  listingHiddenSuccess: (name: string) => `Hidden listing "${name}" from public discovery.`,
  listingRestoredSuccess: (name: string) => `Restored listing "${name}" to public discovery.`,
  reviewHiddenSuccess: (id: string) =>
    `Hidden review #${id}. Public ratings and review summaries will reflect the updated eligibility.`,
  reviewRestoredSuccess: (id: string) =>
    `Restored review #${id}. Public ratings and review summaries will reflect the updated eligibility.`,
  staleConflict:
    'This item changed on the server (409 conflict). The latest queue version has been loaded and your entered reason was kept so you can review and retry.',
  ineligibleConflict:
    'This item is not eligible for moderation right now (409 conflict — for example, its parent provider profile is not approved or its state changed). The queue has been refreshed.',
  forbiddenError: 'Administrator permission required (403 Forbidden).',
  notFoundError: 'The content was not found (404). The queue has been refreshed.',
  loadListingsError: 'Could not load service listings. Please try again.',
  loadReviewsError: 'Could not load public reviews. Please try again.',
  submitError: 'Could not apply moderation decision. Your entered reason was preserved.',
  prev: 'Previous',
  next: 'Next',
  pageSummary: (page: number, totalPages: number, total: number) =>
    `Page ${page} of ${totalPages} · ${total} total`,
  emptyHistory: 'No moderation decisions have been recorded in this session yet.',
  restaurant: 'Restaurant',
  hotel: 'Hotel',
  menuLabel: 'Menu',
  nightlyRateLabel: 'Indicative nightly rate',
  addressLabel: 'Address',
  websiteLabel: 'Website',
  phoneLabel: 'Phone',
  lastDecisionLabel: 'Last decision reason',
  reviewTargetLabel: 'Discovery record',
  reasonPrefix: 'Reason',
  transitionPrefix: 'Transition',
} as const;

function targetKey(namespace: TargetNamespace, id: string): string {
  return `${namespace}:${id}`;
}

function isSafeHttpsPhotoUrl(url: string): boolean {
  if (!url.startsWith('https://')) return false;
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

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
  isAdmin: boolean;
  onExpired?: () => void;
  embedded?: boolean;
  active?: boolean;
};

export function AdminModeration({ isAdmin, onExpired, embedded = false, active = true }: Props) {
  const [tab, setTab] = useState<QueueTab>('services');

  // Services queue state
  const [servicePage, setServicePage] = useState(1);
  const [serviceStatus, setServiceStatus] = useState<ListingQueueFilterStatus | ''>('');
  const [serviceVisibility, setServiceVisibility] = useState<ModerationVisibility | ''>('');
  const [services, setServices] = useState<ModerationListing[]>([]);
  const [servicesTotal, setServicesTotal] = useState(0);
  const [loadingServices, setLoadingServices] = useState(false);
  const [servicesError, setServicesError] = useState('');
  const [expandedServiceIds, setExpandedServiceIds] = useState<Record<string, boolean>>({});

  // Reviews queue state
  const [reviewPage, setReviewPage] = useState(1);
  const [reviewStatus, setReviewStatus] = useState<ModerationVisibility | ''>('');
  const [reviews, setReviews] = useState<ModerationReview[]>([]);
  const [reviewsTotal, setReviewsTotal] = useState(0);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewsError, setReviewsError] = useState('');

  // Shared moderation state (namespaced by target type to prevent cross-tab ID collisions)
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState('');
  const [conflictBanner, setConflictBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [audits, setAudits] = useState<ModerationDecisionAudit[]>([]);

  // Request-sequence and abort guards prevent out-of-order responses or post-unmount updates
  const mountedRef = useRef(true);
  const serviceSeqRef = useRef(0);
  const reviewSeqRef = useRef(0);
  const serviceAbortRef = useRef<AbortController | null>(null);
  const reviewAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      serviceAbortRef.current?.abort();
      reviewAbortRef.current?.abort();
    };
  }, []);

  const loadServices = useCallback(async () => {
    if (!isAdmin) return;
    serviceAbortRef.current?.abort();
    const controller = new AbortController();
    serviceAbortRef.current = controller;
    const seq = ++serviceSeqRef.current;

    setLoadingServices(true);
    setServicesError('');
    try {
      const response = await moderationApi.listServices(
        {
          page: servicePage,
          pageSize: PAGE_SIZE,
          status: serviceStatus || undefined,
          visibility: serviceVisibility || undefined,
        },
        { signal: controller.signal },
      );
      if (!mountedRef.current || controller.signal.aborted || seq !== serviceSeqRef.current) return;
      setServices(response.items);
      setServicesTotal(response.total);
    } catch (error) {
      if (!mountedRef.current || controller.signal.aborted || seq !== serviceSeqRef.current) return;
      if (error instanceof ApiFailure && error.status === 401) {
        onExpired?.();
        return;
      }
      if (error instanceof ApiFailure && error.status === 403) {
        setServicesError(copy.forbiddenError);
        return;
      }
      setServicesError(error instanceof Error ? error.message : copy.loadListingsError);
    } finally {
      if (mountedRef.current && !controller.signal.aborted && seq === serviceSeqRef.current) {
        setLoadingServices(false);
      }
    }
  }, [isAdmin, servicePage, serviceStatus, serviceVisibility, onExpired]);

  const loadReviews = useCallback(async () => {
    if (!isAdmin) return;
    reviewAbortRef.current?.abort();
    const controller = new AbortController();
    reviewAbortRef.current = controller;
    const seq = ++reviewSeqRef.current;

    setLoadingReviews(true);
    setReviewsError('');
    try {
      const response = await moderationApi.listReviews(
        {
          page: reviewPage,
          pageSize: PAGE_SIZE,
          status: reviewStatus || undefined,
        },
        { signal: controller.signal },
      );
      if (!mountedRef.current || controller.signal.aborted || seq !== reviewSeqRef.current) return;
      setReviews(response.items);
      setReviewsTotal(response.total);
    } catch (error) {
      if (!mountedRef.current || controller.signal.aborted || seq !== reviewSeqRef.current) return;
      if (error instanceof ApiFailure && error.status === 401) {
        onExpired?.();
        return;
      }
      if (error instanceof ApiFailure && error.status === 403) {
        setReviewsError(copy.forbiddenError);
        return;
      }
      setReviewsError(error instanceof Error ? error.message : copy.loadReviewsError);
    } finally {
      if (mountedRef.current && !controller.signal.aborted && seq === reviewSeqRef.current) {
        setLoadingReviews(false);
      }
    }
  }, [isAdmin, reviewPage, reviewStatus, onExpired]);

  useEffect(() => {
    if (!active) return;
    void loadServices();
  }, [active, loadServices]);

  useEffect(() => {
    if (!active) return;
    void loadReviews();
  }, [active, loadReviews]);

  const Wrapper = embedded ? 'div' : 'main';
  const wrapperClass = embedded ? 'mod-page' : 'planner-page mod-page';

  if (!isAdmin) {
    return (
      <Wrapper className={wrapperClass} aria-label={copy.deniedTitle}>
        <section className="mod-card">
          {embedded ? <h2>{copy.deniedTitle}</h2> : <h1>{copy.deniedTitle}</h1>}
          <p className="mod-error" role="alert">
            {copy.deniedBody}
          </p>
        </section>
      </Wrapper>
    );
  }

  function validateReason(key: string) {
    const reason = (reasons[key] ?? '').trim();
    if (!reason) setErrorBanner(copy.reasonRequired);
    else if (Array.from(reason).length > MAX_REASON_LENGTH) setErrorBanner(copy.reasonTooLong);
    else return reason;
  }

  async function submitServiceModeration(listing: ModerationListing, action: ModerationAction) {
    if (busyKey) return;
    setStatusBanner('');
    setConflictBanner('');
    setErrorBanner('');

    const key = targetKey('listing', listing.id);
    const trimmedReason = validateReason(key);
    if (!trimmedReason) return;

    setBusyKey(key);
    try {
      const result = await moderationApi.moderateService(listing.id, {
        expectedVersion: listing.version,
        action,
        reason: trimmedReason,
      });
      if (!mountedRef.current) return;
      setAudits((prev) => [result.audit, ...prev]);
      setReasons((prev) => ({ ...prev, [key]: '' }));
      await loadServices();
      if (!mountedRef.current) return;
      setStatusBanner(
        action === 'HIDE'
          ? copy.listingHiddenSuccess(listing.name)
          : copy.listingRestoredSuccess(listing.name),
      );
    } catch (error) {
      if (!mountedRef.current) return;
      if (error instanceof ApiFailure && error.status === 401) {
        onExpired?.();
        return;
      }
      if (error instanceof ApiFailure && error.status === 403) {
        setErrorBanner(error.message || copy.forbiddenError);
        return;
      }
      if (error instanceof ApiFailure && error.status === 404) {
        await loadServices();
        if (!mountedRef.current) return;
        setErrorBanner(error.message || copy.notFoundError);
        return;
      }
      if (error instanceof ApiFailure && error.status === 409) {
        await loadServices();
        if (!mountedRef.current) return;
        const isIneligible =
          error.code === 'INVALID_MODERATION_TRANSITION' ||
          error.code === 'PARENT_PROFILE_NOT_APPROVED';
        const suffix = isIneligible ? copy.ineligibleConflict : copy.staleConflict;
        setConflictBanner(error.message ? `${error.message} ${suffix}` : suffix);
        return;
      }
      setErrorBanner(error instanceof Error ? error.message : copy.submitError);
    } finally {
      if (mountedRef.current) setBusyKey(null);
    }
  }

  async function submitReviewModeration(review: ModerationReview, action: ModerationAction) {
    if (busyKey) return;
    setStatusBanner('');
    setConflictBanner('');
    setErrorBanner('');

    const key = targetKey('review', review.id);
    const trimmedReason = validateReason(key);
    if (!trimmedReason) return;

    setBusyKey(key);
    try {
      const result = await moderationApi.moderateReview(review.id, {
        expectedVersion: review.version,
        action,
        reason: trimmedReason,
      });
      if (!mountedRef.current) return;
      setAudits((prev) => [result.audit, ...prev]);
      setReasons((prev) => ({ ...prev, [key]: '' }));
      await loadReviews();
      if (!mountedRef.current) return;
      setStatusBanner(
        action === 'HIDE'
          ? copy.reviewHiddenSuccess(review.id)
          : copy.reviewRestoredSuccess(review.id),
      );
    } catch (error) {
      if (!mountedRef.current) return;
      if (error instanceof ApiFailure && error.status === 401) {
        onExpired?.();
        return;
      }
      if (error instanceof ApiFailure && error.status === 403) {
        setErrorBanner(error.message || copy.forbiddenError);
        return;
      }
      if (error instanceof ApiFailure && error.status === 404) {
        await loadReviews();
        if (!mountedRef.current) return;
        setErrorBanner(error.message || copy.notFoundError);
        return;
      }
      if (error instanceof ApiFailure && error.status === 409) {
        await loadReviews();
        if (!mountedRef.current) return;
        const isIneligible = error.code === 'INVALID_MODERATION_TRANSITION';
        const suffix = isIneligible ? copy.ineligibleConflict : copy.staleConflict;
        setConflictBanner(error.message ? `${error.message} ${suffix}` : suffix);
        return;
      }
      setErrorBanner(error instanceof Error ? error.message : copy.submitError);
    } finally {
      if (mountedRef.current) setBusyKey(null);
    }
  }

  const hiddenServicesCount = services.filter((item) => item.visibility === 'HIDDEN').length;
  const hiddenReviewsCount = reviews.filter((item) => item.visibility === 'HIDDEN').length;
  const serviceTotalPages = Math.max(1, Math.ceil(servicesTotal / PAGE_SIZE));
  const reviewTotalPages = Math.max(1, Math.ceil(reviewsTotal / PAGE_SIZE));

  return (
    <Wrapper className={wrapperClass} aria-label={copy.title}>
      <div className="mod-header">
        <div>
          {embedded ? <h2>{copy.title}</h2> : <h1>{copy.title}</h1>}
          <p className="mod-subtitle">{copy.subtitle}</p>
        </div>
        <div className="mod-header-actions">
          <button
            type="button"
            className="mod-btn-secondary"
            disabled={loadingServices || loadingReviews}
            onClick={() => {
              void loadServices();
              void loadReviews();
            }}
          >
            {loadingServices || loadingReviews ? copy.refreshing : copy.refresh}
          </button>
        </div>
      </div>

      <div className="mod-kpi-grid" aria-label="Moderation counts">
        <div className="mod-kpi">
          <small>{copy.kpiListings}</small>
          <strong>{servicesTotal}</strong>
        </div>
        <div className="mod-kpi">
          <small>{copy.kpiReviews}</small>
          <strong>{reviewsTotal}</strong>
        </div>
        <div className="mod-kpi">
          <small>{copy.kpiHiddenListings}</small>
          <strong>{hiddenServicesCount}</strong>
        </div>
        <div className="mod-kpi">
          <small>{copy.kpiHiddenReviews}</small>
          <strong>{hiddenReviewsCount}</strong>
        </div>
      </div>

      {statusBanner && (
        <p className="mod-status" role="status">
          {statusBanner}
        </p>
      )}
      {conflictBanner && (
        <p className="mod-warning" role="alert">
          {conflictBanner}
        </p>
      )}
      {errorBanner && (
        <p className="mod-error" role="alert">
          {errorBanner}
        </p>
      )}

      <div className="mod-tabs" role="tablist" aria-label="Moderation queues">
        <button
          type="button"
          role="tab"
          className="mod-tab"
          aria-selected={tab === 'services'}
          onClick={() => setTab('services')}
        >
          {copy.tabServices} ({servicesTotal})
        </button>
        <button
          type="button"
          role="tab"
          className="mod-tab"
          aria-selected={tab === 'reviews'}
          onClick={() => setTab('reviews')}
        >
          {copy.tabReviews} ({reviewsTotal})
        </button>
        <button
          type="button"
          role="tab"
          className="mod-tab"
          aria-selected={tab === 'history'}
          onClick={() => setTab('history')}
        >
          {copy.tabHistory} ({audits.length})
        </button>
      </div>

      {tab === 'services' && (
        <section className="mod-card" aria-label={copy.tabServices}>
          <div className="mod-card-toolbar">
            <h2>{copy.tabServices}</h2>
            <div className="mod-filter-group">
              <label className="mod-filter-control">
                <span>{copy.filterStatus}</span>
                <select
                  aria-label={`${copy.filterStatus} (${copy.tabServices})`}
                  value={serviceStatus}
                  onChange={(event) => {
                    setServicePage(1);
                    setServiceStatus(event.target.value as ListingQueueFilterStatus | '');
                  }}
                >
                  <option value="">{copy.allStatuses}</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="PENDING">PENDING</option>
                  <option value="REJECTED">REJECTED</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
              </label>
              <label className="mod-filter-control">
                <span>{copy.filterVisibility}</span>
                <select
                  aria-label={`${copy.filterVisibility} (${copy.tabServices})`}
                  value={serviceVisibility}
                  onChange={(event) => {
                    setServicePage(1);
                    setServiceVisibility(event.target.value as ModerationVisibility | '');
                  }}
                >
                  <option value="">{copy.allStatuses}</option>
                  <option value="VISIBLE">{copy.visibilityVisible}</option>
                  <option value="HIDDEN">{copy.visibilityHidden}</option>
                </select>
              </label>
            </div>
          </div>

          {loadingServices && (
            <p className="mod-empty" role="status">
              {copy.loadingListings}
            </p>
          )}

          {!loadingServices && servicesError && (
            <div className="mod-error" role="alert">
              <p>{servicesError}</p>
              <button
                type="button"
                className="mod-btn-secondary"
                onClick={() => void loadServices()}
              >
                {copy.retry}
              </button>
            </div>
          )}

          {!loadingServices && !servicesError && services.length === 0 && (
            <p className="mod-empty">{copy.emptyListings}</p>
          )}

          {!loadingServices && !servicesError && services.length > 0 && (
            <ul className="mod-list">
              {services.map((listing) => {
                const isExpanded = Boolean(expandedServiceIds[listing.id]);
                const parentUnapproved = isParentProfileUnapproved(listing);
                const canModerate = canModerateListing(listing);
                const key = targetKey('listing', listing.id);
                const isBusy = busyKey === key;
                const safePhotos = (listing.photoUrls ?? []).filter(isSafeHttpsPhotoUrl);

                return (
                  <li key={listing.id} className="mod-item">
                    <div className="mod-item-top">
                      <div>
                        <strong>{listing.name}</strong> ·{' '}
                        <span>{listing.kind === 'RESTAURANT' ? copy.restaurant : copy.hotel}</span>
                      </div>
                      <div className="mod-badges">
                        <span className={`mod-badge mod-badge--${listing.status.toLowerCase()}`}>
                          {listing.status} · v{listing.version}
                        </span>
                        <span
                          className={`mod-badge mod-badge--${listing.visibility.toLowerCase()}`}
                        >
                          {listing.visibility}
                        </span>
                      </div>
                    </div>

                    <p className="mod-item-meta">
                      {listing.region} · {listing.address}
                    </p>

                    <div className="mod-actions">
                      <button
                        type="button"
                        className="mod-btn-secondary"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedServiceIds((prev) => ({
                            ...prev,
                            [listing.id]: !prev[listing.id],
                          }))
                        }
                      >
                        {isExpanded ? copy.hideDetails : copy.details}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="mod-details-box">
                        <p className="mod-item-content">{listing.description}</p>
                        <div>
                          <strong>{copy.addressLabel}:</strong> {listing.address}
                        </div>
                        {listing.kind === 'RESTAURANT' &&
                          listing.menuItems &&
                          listing.menuItems.length > 0 && (
                            <div>
                              <strong>{copy.menuLabel}:</strong>{' '}
                              {listing.menuItems
                                .map((m) => `${m.name} (${formatVnd(m.priceVnd)})`)
                                .join(', ')}
                            </div>
                          )}
                        {listing.kind === 'HOTEL' &&
                          typeof listing.indicativeNightlyPriceVnd === 'number' && (
                            <div>
                              <strong>{copy.nightlyRateLabel}:</strong>{' '}
                              {formatVnd(listing.indicativeNightlyPriceVnd)}
                            </div>
                          )}
                        {listing.websiteUrl && (
                          <div>
                            <strong>{copy.websiteLabel}:</strong> {listing.websiteUrl}
                          </div>
                        )}
                        {listing.phone && (
                          <div>
                            <strong>{copy.phoneLabel}:</strong> {listing.phone}
                          </div>
                        )}
                        {listing.lastDecisionReason && (
                          <div>
                            <strong>{copy.lastDecisionLabel}:</strong> {listing.lastDecisionReason}
                          </div>
                        )}
                        {safePhotos.length > 0 && (
                          <div className="mod-photos">
                            {safePhotos.map((url) => (
                              <img key={url} src={url} alt={listing.name} />
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {canModerate ? (
                      <>
                        <label
                          className="mod-reason-field"
                          htmlFor={`mod-svc-reason-${listing.id}`}
                        >
                          <span>{copy.reasonLabel}</span>
                          <input
                            id={`mod-svc-reason-${listing.id}`}
                            value={reasons[key] ?? ''}
                            placeholder={copy.reasonPlaceholder}
                            disabled={isBusy}
                            onChange={(event) =>
                              setReasons((prev) => ({
                                ...prev,
                                [key]: event.target.value,
                              }))
                            }
                          />
                        </label>
                        <div className="mod-actions">
                          {listing.visibility === 'VISIBLE' ? (
                            <button
                              type="button"
                              className="mod-btn-danger"
                              disabled={isBusy}
                              onClick={() => void submitServiceModeration(listing, 'HIDE')}
                            >
                              {isBusy ? copy.saving : copy.hideListing}
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="mod-btn-primary"
                              disabled={isBusy}
                              onClick={() => void submitServiceModeration(listing, 'RESTORE')}
                            >
                              {isBusy ? copy.saving : copy.restoreListing}
                            </button>
                          )}
                        </div>
                      </>
                    ) : (
                      <p className="mod-item-meta">
                        {listing.status === 'ARCHIVED'
                          ? copy.archivedNote
                          : parentUnapproved
                            ? copy.parentUnapprovedNote
                            : copy.ineligibleListingNote}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mod-pagination">
            <span>{copy.pageSummary(servicePage, serviceTotalPages, servicesTotal)}</span>
            <div className="mod-actions">
              <button
                type="button"
                className="mod-btn-secondary"
                disabled={servicePage <= 1 || loadingServices}
                onClick={() => setServicePage((p) => Math.max(1, p - 1))}
              >
                {copy.prev}
              </button>
              <button
                type="button"
                className="mod-btn-secondary"
                disabled={servicePage >= serviceTotalPages || loadingServices}
                onClick={() => setServicePage((p) => p + 1)}
              >
                {copy.next}
              </button>
            </div>
          </div>
        </section>
      )}

      {tab === 'reviews' && (
        <section className="mod-card" aria-label={copy.tabReviews}>
          <div className="mod-card-toolbar">
            <h2>{copy.tabReviews}</h2>
            <label className="mod-filter-control">
              <span>{copy.filterStatus}</span>
              <select
                aria-label={`${copy.filterStatus} (${copy.tabReviews})`}
                value={reviewStatus}
                onChange={(event) => {
                  setReviewPage(1);
                  setReviewStatus(event.target.value as ModerationVisibility | '');
                }}
              >
                <option value="">{copy.allStatuses}</option>
                <option value="VISIBLE">VISIBLE</option>
                <option value="HIDDEN">HIDDEN</option>
              </select>
            </label>
          </div>

          <p className="mod-item-meta">{copy.reviewPrivacyNote}</p>

          {loadingReviews && (
            <p className="mod-empty" role="status">
              {copy.loadingReviews}
            </p>
          )}

          {!loadingReviews && reviewsError && (
            <div className="mod-error" role="alert">
              <p>{reviewsError}</p>
              <button
                type="button"
                className="mod-btn-secondary"
                onClick={() => void loadReviews()}
              >
                {copy.retry}
              </button>
            </div>
          )}

          {!loadingReviews && !reviewsError && reviews.length === 0 && (
            <p className="mod-empty">{copy.emptyReviews}</p>
          )}

          {!loadingReviews && !reviewsError && reviews.length > 0 && (
            <ul className="mod-list">
              {reviews.map((review) => {
                const key = targetKey('review', review.id);
                const isBusy = busyKey === key;
                return (
                  <li key={review.id} className="mod-item">
                    <div className="mod-item-top">
                      <strong>
                        #{review.id} · ★ {review.rating}/5 ({copy.reviewTargetLabel}:{' '}
                        {review.recordId})
                      </strong>
                      <span className={`mod-badge mod-badge--${review.visibility.toLowerCase()}`}>
                        {review.visibility} · v{review.version}
                      </span>
                    </div>

                    <p className="mod-item-content">{review.content}</p>

                    <label className="mod-reason-field" htmlFor={`mod-rev-reason-${review.id}`}>
                      <span>{copy.reasonLabel}</span>
                      <input
                        id={`mod-rev-reason-${review.id}`}
                        value={reasons[key] ?? ''}
                        placeholder={copy.reasonPlaceholder}
                        disabled={isBusy}
                        onChange={(event) =>
                          setReasons((prev) => ({
                            ...prev,
                            [key]: event.target.value,
                          }))
                        }
                      />
                    </label>

                    <div className="mod-actions">
                      {review.visibility === 'VISIBLE' ? (
                        <button
                          type="button"
                          className="mod-btn-danger"
                          disabled={isBusy}
                          onClick={() => void submitReviewModeration(review, 'HIDE')}
                        >
                          {isBusy ? copy.saving : copy.hideReview}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="mod-btn-primary"
                          disabled={isBusy}
                          onClick={() => void submitReviewModeration(review, 'RESTORE')}
                        >
                          {isBusy ? copy.saving : copy.restoreReview}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mod-pagination">
            <span>{copy.pageSummary(reviewPage, reviewTotalPages, reviewsTotal)}</span>
            <div className="mod-actions">
              <button
                type="button"
                className="mod-btn-secondary"
                disabled={reviewPage <= 1 || loadingReviews}
                onClick={() => setReviewPage((p) => Math.max(1, p - 1))}
              >
                {copy.prev}
              </button>
              <button
                type="button"
                className="mod-btn-secondary"
                disabled={reviewPage >= reviewTotalPages || loadingReviews}
                onClick={() => setReviewPage((p) => p + 1)}
              >
                {copy.next}
              </button>
            </div>
          </div>
        </section>
      )}

      {tab === 'history' && (
        <section className="mod-card" aria-label={copy.tabHistory}>
          <h2>{copy.tabHistory}</h2>
          {audits.length === 0 ? (
            <p className="mod-empty">{copy.emptyHistory}</p>
          ) : (
            <ul className="mod-audit-list">
              {audits.map((audit) => (
                <li key={audit.id} className="mod-audit-item">
                  <strong>
                    {audit.action} · {audit.targetType} #{audit.targetId} (v{audit.targetVersion})
                  </strong>
                  <span>
                    {copy.transitionPrefix}: {audit.previousState} → {audit.resultingState}
                  </span>
                  {audit.reason && (
                    <span>
                      {copy.reasonPrefix}: {audit.reason}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </Wrapper>
  );
}
