import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiFailure } from '../api';
import { adminApprovalApi } from './api';
import type {
  AdminDecisionAudit,
  AdminProviderProfile,
  ApprovalAction,
  ProviderQueueFilterStatus,
  ServiceQueueFilterStatus,
  ServiceVisibility,
} from './api';
import { moderationApi } from '../moderation/api';
import type {
  ModerationAction,
  ModerationListing,
  ModerationReview,
  ModerationVisibility,
} from '../moderation/api';
import { AdminHistoryTab } from './AdminHistoryTab';
import { AdminProvidersTab } from './AdminProvidersTab';
import { AdminReviewsTab } from './AdminReviewsTab';
import { AdminServicesTab } from './AdminServicesTab';
import './admin.css';

type WorkspaceTab = 'providers' | 'services' | 'reviews' | 'history';
type TargetNamespace = 'provider' | 'service' | 'review';

const PAGE_SIZE = 20;
const MAX_REASON_LENGTH = 1000;

function targetKey(namespace: TargetNamespace, id: string): string {
  return `${namespace}:${id}`;
}

function statusLabel(status: string): string {
  switch (status) {
    case 'PENDING':
      return 'Pending review';
    case 'APPROVED':
      return 'Approved';
    case 'REJECTED':
      return 'Rejected';
    case 'ARCHIVED':
      return 'Archived';
    case 'DRAFT':
      return 'Draft';
    default:
      return status;
  }
}

type Props = {
  isAdmin: boolean;
  onExpired?: () => void;
};

export function AdminWorkspace({ isAdmin, onExpired }: Props) {
  const [tab, setTab] = useState<WorkspaceTab>('providers');

  // Provider applications queue
  const [providerPage, setProviderPage] = useState(1);
  const [providerStatus, setProviderStatus] = useState<ProviderQueueFilterStatus | ''>('');
  const [providers, setProviders] = useState<AdminProviderProfile[]>([]);
  const [providersTotal, setProvidersTotal] = useState(0);
  const [loadingProviders, setLoadingProviders] = useState(false);
  const [providersError, setProvidersError] = useState('');

  // Unified service listings queue (approval + hide/restore moderation)
  const [servicePage, setServicePage] = useState(1);
  const [serviceStatus, setServiceStatus] = useState<ServiceQueueFilterStatus | ''>('');
  const [serviceVisibility, setServiceVisibility] = useState<ServiceVisibility | ''>('');
  const [services, setServices] = useState<ModerationListing[]>([]);
  const [servicesTotal, setServicesTotal] = useState(0);
  const [loadingServices, setLoadingServices] = useState(false);
  const [servicesError, setServicesError] = useState('');

  // Review moderation queue
  const [reviewPage, setReviewPage] = useState(1);
  const [reviewStatus, setReviewStatus] = useState<ModerationVisibility | ''>('');
  const [reviews, setReviews] = useState<ModerationReview[]>([]);
  const [reviewsTotal, setReviewsTotal] = useState(0);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewsError, setReviewsError] = useState('');

  // Shared notes, banners, and unified session audit log
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState('');
  const [conflictBanner, setConflictBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [audits, setAudits] = useState<AdminDecisionAudit[]>([]);

  // Sequence & abort guards
  const mountedRef = useRef(true);
  const providerSeqRef = useRef(0);
  const serviceSeqRef = useRef(0);
  const reviewSeqRef = useRef(0);
  const providerAbortRef = useRef<AbortController | null>(null);
  const serviceAbortRef = useRef<AbortController | null>(null);
  const reviewAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      providerAbortRef.current?.abort();
      serviceAbortRef.current?.abort();
      reviewAbortRef.current?.abort();
    };
  }, []);

  const loadProviders = useCallback(async () => {
    if (!isAdmin) return;
    providerAbortRef.current?.abort();
    const controller = new AbortController();
    providerAbortRef.current = controller;
    const seq = ++providerSeqRef.current;

    setLoadingProviders(true);
    setProvidersError('');
    try {
      const response = await adminApprovalApi.listProviders(
        {
          page: providerPage,
          pageSize: PAGE_SIZE,
          status: providerStatus || undefined,
        },
        { signal: controller.signal },
      );
      if (!mountedRef.current || controller.signal.aborted || seq !== providerSeqRef.current)
        return;
      if (response.items.length === 0 && response.total > 0 && providerPage > 1) {
        setProviderPage(Math.max(1, Math.ceil(response.total / PAGE_SIZE)));
        return;
      }
      setProviders(response.items);
      setProvidersTotal(response.total);
    } catch (error) {
      if (!mountedRef.current || controller.signal.aborted || seq !== providerSeqRef.current)
        return;
      if (error instanceof ApiFailure && error.status === 401) {
        onExpired?.();
        return;
      }
      if (error instanceof ApiFailure && error.status === 403) {
        setProvidersError('Administrator permission is required to view this queue.');
        return;
      }
      setProvidersError(
        error instanceof Error
          ? error.message
          : 'Could not load provider applications. Please try again.',
      );
    } finally {
      if (mountedRef.current && !controller.signal.aborted && seq === providerSeqRef.current) {
        setLoadingProviders(false);
      }
    }
  }, [isAdmin, providerPage, providerStatus, onExpired]);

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
      if (response.items.length === 0 && response.total > 0 && servicePage > 1) {
        setServicePage(Math.max(1, Math.ceil(response.total / PAGE_SIZE)));
        return;
      }
      setServices(response.items);
      setServicesTotal(response.total);
    } catch (error) {
      if (!mountedRef.current || controller.signal.aborted || seq !== serviceSeqRef.current) return;
      if (error instanceof ApiFailure && error.status === 401) {
        onExpired?.();
        return;
      }
      if (error instanceof ApiFailure && error.status === 403) {
        setServicesError('Administrator permission is required to view this queue.');
        return;
      }
      setServicesError(
        error instanceof Error
          ? error.message
          : 'Could not load service listings. Please try again.',
      );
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
      if (response.items.length === 0 && response.total > 0 && reviewPage > 1) {
        setReviewPage(Math.max(1, Math.ceil(response.total / PAGE_SIZE)));
        return;
      }
      setReviews(response.items);
      setReviewsTotal(response.total);
    } catch (error) {
      if (!mountedRef.current || controller.signal.aborted || seq !== reviewSeqRef.current) return;
      if (error instanceof ApiFailure && error.status === 401) {
        onExpired?.();
        return;
      }
      if (error instanceof ApiFailure && error.status === 403) {
        setReviewsError('Administrator permission is required to view this queue.');
        return;
      }
      setReviewsError(
        error instanceof Error ? error.message : 'Could not load public reviews. Please try again.',
      );
    } finally {
      if (mountedRef.current && !controller.signal.aborted && seq === reviewSeqRef.current) {
        setLoadingReviews(false);
      }
    }
  }, [isAdmin, reviewPage, reviewStatus, onExpired]);

  useEffect(() => {
    void loadProviders();
  }, [loadProviders]);

  useEffect(() => {
    void loadServices();
  }, [loadServices]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  if (!isAdmin) {
    return (
      <main className="planner-page admin-page" aria-label="Administrator access required">
        <section className="admin-card">
          <h1>Administrator access required</h1>
          <p className="admin-error" role="alert">
            Only administrators can access Admin Management queues. Non-admin API requests are
            rejected by the server (403).
          </p>
        </section>
      </main>
    );
  }

  function clearBanners() {
    setStatusBanner('');
    setConflictBanner('');
    setErrorBanner('');
  }

  function validateReason(key: string, required: boolean): string | null | undefined {
    const trimmed = (reasons[key] ?? '').trim();
    if (required && !trimmed) {
      setErrorBanner('Please enter a brief reason before completing this action.');
      return undefined;
    }
    if (Array.from(trimmed).length > MAX_REASON_LENGTH) {
      setErrorBanner(`Please keep the note under ${MAX_REASON_LENGTH} characters.`);
      return undefined;
    }
    return trimmed || null;
  }

  async function handleActionError(
    error: unknown,
    reload: () => Promise<void>,
    fallbackMessage: string,
  ) {
    if (!mountedRef.current) return;
    if (error instanceof ApiFailure && error.status === 401) {
      onExpired?.();
      return;
    }
    if (error instanceof ApiFailure && error.status === 403) {
      setErrorBanner(error.message || 'Administrator permission is required.');
      return;
    }
    if (error instanceof ApiFailure && error.status === 404) {
      await reload();
      if (!mountedRef.current) return;
      setErrorBanner(
        error.message || 'This item is no longer available. The list has been refreshed.',
      );
      return;
    }
    if (error instanceof ApiFailure && error.status === 409) {
      await reload();
      if (!mountedRef.current) return;
      const friendlyDetail =
        error.code === 'PARENT_PROFILE_NOT_APPROVED'
          ? 'Approve the parent business profile before approving or restoring this listing. Your note was kept.'
          : error.code === 'DISCOVERY_RECORD_ALREADY_LINKED'
            ? 'Another active listing is already linked to this place. Review the existing link before trying again.'
            : error.code === 'INVALID_STATE_TRANSITION' ||
                error.code === 'INVALID_MODERATION_TRANSITION'
              ? 'This item changed state before your action was saved. The latest details are now loaded.'
              : 'This item was updated by someone else. We reloaded the latest details and kept your note so you can review and try again.';
      setConflictBanner(error.message ? `${error.message} ${friendlyDetail}` : friendlyDetail);
      return;
    }
    setErrorBanner(error instanceof Error ? error.message : fallbackMessage);
  }

  async function decideProvider(profile: AdminProviderProfile, action: ApprovalAction) {
    if (busyKey) return;
    clearBanners();
    const key = targetKey('provider', profile.id);
    const reason = validateReason(key, action === 'REJECT');
    if (reason === undefined) return;

    setBusyKey(key);
    try {
      const payload = reason
        ? { expectedVersion: profile.version, action, reason }
        : { expectedVersion: profile.version, action };
      const result = await adminApprovalApi.decideProvider(profile.id, payload);
      if (!mountedRef.current) return;
      setAudits((prev) => [result.audit, ...prev]);
      setReasons((prev) => ({ ...prev, [key]: '' }));
      await loadProviders();
      if (action === 'APPROVE') {
        void loadServices();
      }
      if (!mountedRef.current) return;
      setStatusBanner(
        action === 'APPROVE'
          ? `Approved "${profile.businessName}". The account now has Provider access.`
          : `Rejected "${profile.businessName}" and sent your feedback to the applicant.`,
      );
    } catch (error) {
      await handleActionError(
        error,
        loadProviders,
        'Could not save decision. Your note was preserved.',
      );
    } finally {
      if (mountedRef.current) setBusyKey(null);
    }
  }

  async function decideService(listing: ModerationListing, action: ApprovalAction) {
    if (busyKey) return;
    clearBanners();
    const key = targetKey('service', listing.id);
    const reason = validateReason(key, action === 'REJECT');
    if (reason === undefined) return;

    setBusyKey(key);
    try {
      const payload = reason
        ? { expectedVersion: listing.version, action, reason }
        : { expectedVersion: listing.version, action };
      const result = await adminApprovalApi.decideService(listing.id, payload);
      if (!mountedRef.current) return;
      setAudits((prev) => [result.audit, ...prev]);
      setReasons((prev) => ({ ...prev, [key]: '' }));
      await loadServices();
      if (!mountedRef.current) return;
      setStatusBanner(
        action === 'APPROVE'
          ? listing.visibility === 'HIDDEN'
            ? `Approved "${listing.name}". It remains hidden until restored.`
            : `Approved "${listing.name}" for public discovery.`
          : `Rejected "${listing.name}" and sent your feedback to the provider.`,
      );
    } catch (error) {
      await handleActionError(
        error,
        loadServices,
        'Could not save listing decision. Your note was preserved.',
      );
    } finally {
      if (mountedRef.current) setBusyKey(null);
    }
  }

  async function moderateService(listing: ModerationListing, action: ModerationAction) {
    if (busyKey) return;
    clearBanners();
    const key = targetKey('service', listing.id);
    const reason = validateReason(key, true);
    if (!reason) return;

    setBusyKey(key);
    try {
      const result = await moderationApi.moderateService(listing.id, {
        expectedVersion: listing.version,
        action,
        reason,
      });
      if (!mountedRef.current) return;
      setAudits((prev) => [result.audit, ...prev]);
      setReasons((prev) => ({ ...prev, [key]: '' }));
      await loadServices();
      if (!mountedRef.current) return;
      setStatusBanner(
        action === 'HIDE'
          ? `Hidden "${listing.name}" from public discovery.`
          : `Restored "${listing.name}" to public discovery.`,
      );
    } catch (error) {
      await handleActionError(
        error,
        loadServices,
        'Could not update listing visibility. Your note was preserved.',
      );
    } finally {
      if (mountedRef.current) setBusyKey(null);
    }
  }

  async function moderateReview(review: ModerationReview, action: ModerationAction) {
    if (busyKey) return;
    clearBanners();
    const key = targetKey('review', review.id);
    const reason = validateReason(key, true);
    if (!reason) return;

    setBusyKey(key);
    try {
      const result = await moderationApi.moderateReview(review.id, {
        expectedVersion: review.version,
        action,
        reason,
      });
      if (!mountedRef.current) return;
      setAudits((prev) => [result.audit, ...prev]);
      setReasons((prev) => ({ ...prev, [key]: '' }));
      await loadReviews();
      if (!mountedRef.current) return;
      setStatusBanner(
        action === 'HIDE'
          ? 'Hidden review from public discovery and refreshed ratings.'
          : 'Restored review to public discovery and refreshed ratings.',
      );
    } catch (error) {
      await handleActionError(
        error,
        loadReviews,
        'Could not update review visibility. Your note was preserved.',
      );
    } finally {
      if (mountedRef.current) setBusyKey(null);
    }
  }

  const pendingProvidersCount = providers.filter((p) => p.status === 'PENDING').length;
  const pendingServicesCount = services.filter((s) => s.status === 'PENDING').length;
  const hiddenServicesCount = services.filter((s) => s.visibility === 'HIDDEN').length;
  const hiddenReviewsCount = reviews.filter((r) => r.visibility === 'HIDDEN').length;
  const isRefreshing = loadingProviders || loadingServices || loadingReviews;

  return (
    <main className="planner-page admin-page" aria-label="Admin Management">
      <div className="admin-header">
        <div>
          <h1>Admin Management</h1>
          <p className="admin-subtitle">
            Review partner applications, approve or moderate service listings, and moderate public
            reviews.
          </p>
        </div>
        <div className="admin-header-actions">
          <button
            type="button"
            className="admin-btn-secondary"
            disabled={isRefreshing}
            onClick={() => {
              void loadProviders();
              void loadServices();
              void loadReviews();
            }}
          >
            {isRefreshing ? 'Refreshing…' : 'Refresh queues'}
          </button>
        </div>
      </div>

      <div className="admin-kpi-grid" aria-label="Admin queue summary">
        <div className="admin-kpi">
          <small>Pending applications (on page)</small>
          <strong>{pendingProvidersCount}</strong>
        </div>
        <div className="admin-kpi">
          <small>Pending listings (on page)</small>
          <strong>{pendingServicesCount}</strong>
        </div>
        <div className="admin-kpi">
          <small>Hidden listings (on page)</small>
          <strong>{hiddenServicesCount}</strong>
        </div>
        <div className="admin-kpi">
          <small>Hidden reviews (on page)</small>
          <strong>{hiddenReviewsCount}</strong>
        </div>
      </div>

      {statusBanner && (
        <p className="admin-status" role="status">
          {statusBanner}
        </p>
      )}
      {conflictBanner && (
        <p className="admin-warning" role="alert">
          {conflictBanner}
        </p>
      )}
      {errorBanner && (
        <p className="admin-error" role="alert">
          {errorBanner}
        </p>
      )}

      <div className="admin-tabs" role="tablist" aria-label="Admin Management queues">
        <button
          type="button"
          role="tab"
          className="admin-tab"
          aria-selected={tab === 'providers'}
          onClick={() => setTab('providers')}
        >
          Provider Applications ({providersTotal})
        </button>
        <button
          type="button"
          role="tab"
          className="admin-tab"
          aria-selected={tab === 'services'}
          onClick={() => setTab('services')}
        >
          Service Listings ({servicesTotal})
        </button>
        <button
          type="button"
          role="tab"
          className="admin-tab"
          aria-selected={tab === 'reviews'}
          onClick={() => setTab('reviews')}
        >
          Review Moderation ({reviewsTotal})
        </button>
        <button
          type="button"
          role="tab"
          className="admin-tab"
          aria-selected={tab === 'history'}
          onClick={() => setTab('history')}
        >
          Audit History ({audits.length})
        </button>
      </div>

      {tab === 'providers' && (
        <AdminProvidersTab
          providers={providers}
          total={providersTotal}
          page={providerPage}
          pageSize={PAGE_SIZE}
          statusFilter={providerStatus}
          loading={loadingProviders}
          error={providersError}
          reasons={reasons}
          busyKey={busyKey}
          maxReasonLength={MAX_REASON_LENGTH}
          statusLabel={statusLabel}
          onStatusFilterChange={(next) => {
            setProviderPage(1);
            setProviderStatus(next);
          }}
          onPageChange={setProviderPage}
          onRetry={() => void loadProviders()}
          onReasonChange={(key, value) => setReasons((prev) => ({ ...prev, [key]: value }))}
          onDecide={(profile, action) => void decideProvider(profile, action)}
        />
      )}

      {tab === 'services' && (
        <AdminServicesTab
          services={services}
          total={servicesTotal}
          page={servicePage}
          pageSize={PAGE_SIZE}
          statusFilter={serviceStatus}
          visibilityFilter={serviceVisibility}
          loading={loadingServices}
          error={servicesError}
          reasons={reasons}
          busyKey={busyKey}
          maxReasonLength={MAX_REASON_LENGTH}
          statusLabel={statusLabel}
          onStatusFilterChange={(next) => {
            setServicePage(1);
            setServiceStatus(next);
          }}
          onVisibilityFilterChange={(next) => {
            setServicePage(1);
            setServiceVisibility(next);
          }}
          onPageChange={setServicePage}
          onRetry={() => void loadServices()}
          onReasonChange={(key, value) => setReasons((prev) => ({ ...prev, [key]: value }))}
          onDecide={(listing, action) => void decideService(listing, action)}
          onModerate={(listing, action) => void moderateService(listing, action)}
        />
      )}

      {tab === 'reviews' && (
        <AdminReviewsTab
          reviews={reviews}
          total={reviewsTotal}
          page={reviewPage}
          pageSize={PAGE_SIZE}
          statusFilter={reviewStatus}
          loading={loadingReviews}
          error={reviewsError}
          reasons={reasons}
          busyKey={busyKey}
          maxReasonLength={MAX_REASON_LENGTH}
          onStatusFilterChange={(next) => {
            setReviewPage(1);
            setReviewStatus(next);
          }}
          onPageChange={setReviewPage}
          onRetry={() => void loadReviews()}
          onReasonChange={(key, value) => setReasons((prev) => ({ ...prev, [key]: value }))}
          onModerate={(review, action) => void moderateReview(review, action)}
        />
      )}

      {tab === 'history' && <AdminHistoryTab audits={audits} />}
    </main>
  );
}
