import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiFailure } from '../api';
import { adminApprovalApi, formatVnd, isSafeHttpsPhotoUrl } from './api';
import type {
  AdminDecisionAudit,
  AdminProviderProfile,
  AdminServiceListing,
  ApprovalAction,
  ProviderQueueFilterStatus,
  ServiceQueueFilterStatus,
  ServiceVisibility,
} from './api';
import './admin.css';

type QueueTab = 'providers' | 'services' | 'history';
type TargetNamespace = 'provider' | 'service';

const PAGE_SIZE = 20;

const copy = {
  title: 'Provider & Listing Approvals',
  subtitle:
    'Review submitted provider profiles and service listings with versioned approve/reject decisions and immutable audit records.',
  refresh: 'Refresh queues',
  refreshing: 'Refreshing…',
  deniedTitle: 'Administrator access required',
  deniedBody:
    'Only administrators can review provider applications or approve and reject service listings. Non-admin API requests are rejected by the server (403).',
  kpiProviders: 'Provider applications',
  kpiPendingProviders: 'Pending profiles (page)',
  kpiServices: 'Service listings',
  kpiPendingServices: 'Pending listings (page)',
  tabProviders: 'Provider profiles',
  tabServices: 'Service listings',
  tabHistory: 'Decision history',
  filterStatus: 'Filter status',
  filterVisibility: 'Visibility',
  allStatuses: 'All',
  loadingProviders: 'Loading provider applications…',
  loadingServices: 'Loading service listings…',
  emptyProviders: 'No provider applications match the current filter.',
  emptyServices: 'No service listings match the current filter.',
  retry: 'Try again',
  details: 'Details',
  hideDetails: 'Hide details',
  reasonLabel: 'Decision reason (optional for Approve, required for Reject)',
  reasonPlaceholder: 'Enter feedback or rejection reason…',
  rejectReasonRequired: 'A non-blank reason is required to reject a submission.',
  approve: 'Approve',
  reject: 'Reject',
  saving: 'Submitting…',
  nonPendingProfileNote: 'Only pending provider profiles can be approved or rejected.',
  nonPendingServiceNote: 'Only pending service listings can be approved or rejected.',
  hiddenReapprovalNote:
    'Visibility is HIDDEN: approving updates approval status while keeping this listing hidden from public discovery until a separate moderation restore.',
  parentPendingNote: (status: string) =>
    `Parent provider profile is ${status}: approve the provider profile before approving this listing.`,
  providerApprovedSuccess: (name: string) =>
    `Approved provider profile "${name}". The applicant now has the PROVIDER role; unapproved listings remain nonpublic.`,
  providerRejectedSuccess: (name: string) => `Rejected provider profile "${name}".`,
  serviceApprovedSuccess: (name: string, hidden: boolean) =>
    hidden
      ? `Approved service listing "${name}". Its HIDDEN visibility was preserved until a separate moderation restore.`
      : `Approved service listing "${name}" for public discovery.`,
  serviceRejectedSuccess: (name: string) => `Rejected service listing "${name}".`,
  staleConflict:
    'This submission changed on the server (409 conflict). The latest version has been loaded and your entered reason was kept so you can review and retry.',
  parentNotApprovedConflict:
    'The parent provider profile is not approved yet (409 conflict). Approve the provider profile first; your entered reason was preserved.',
  discoveryAlreadyLinkedConflict:
    'Another active service listing is already linked to this discovery place (409 conflict). Review the linked place before retrying.',
  invalidTransitionConflict:
    'This submission is no longer pending (409 conflict). The queue has been refreshed.',
  forbiddenError: 'Administrator permission required (403 Forbidden).',
  notFoundError: 'The submission was not found (404). The queue has been refreshed.',
  loadProvidersError: 'Could not load provider applications. Please try again.',
  loadServicesError: 'Could not load service listings. Please try again.',
  submitError: 'Could not record approval decision. Your entered reason was preserved.',
  prev: 'Previous',
  next: 'Next',
  pageSummary: (page: number, totalPages: number, total: number) =>
    `Page ${page} of ${totalPages} · ${total} total`,
  emptyHistory: 'No approval decisions have been recorded in this session yet.',
  restaurant: 'Restaurant',
  hotel: 'Hotel',
  addressLabel: 'Address',
  emailLabel: 'Contact email',
  websiteLabel: 'Website',
  phoneLabel: 'Phone',
  menuLabel: 'Menu',
  nightlyRateLabel: 'Indicative nightly rate',
  providerIdLabel: 'Provider profile ID',
  lastDecisionLabel: 'Last decision reason',
  reasonPrefix: 'Reason',
  transitionPrefix: 'Transition',
} as const;

function targetKey(namespace: TargetNamespace, id: string): string {
  return `${namespace}:${id}`;
}

type Props = {
  isAdmin: boolean;
  onExpired?: () => void;
  embedded?: boolean;
  active?: boolean;
};

export function AdminApproval({ isAdmin, onExpired, embedded = false, active = true }: Props) {
  const [tab, setTab] = useState<QueueTab>('providers');

  // Provider profiles queue state
  const [providerPage, setProviderPage] = useState(1);
  const [providerStatus, setProviderStatus] = useState<ProviderQueueFilterStatus | ''>('');
  const [providers, setProviders] = useState<AdminProviderProfile[]>([]);
  const [providersTotal, setProvidersTotal] = useState(0);
  const [loadingProviders, setLoadingProviders] = useState(false);
  const [providersError, setProvidersError] = useState('');
  const [expandedProviderIds, setExpandedProviderIds] = useState<Record<string, boolean>>({});

  // Service listings queue state
  const [servicePage, setServicePage] = useState(1);
  const [serviceStatus, setServiceStatus] = useState<ServiceQueueFilterStatus | ''>('');
  const [serviceVisibility, setServiceVisibility] = useState<ServiceVisibility | ''>('');
  const [services, setServices] = useState<AdminServiceListing[]>([]);
  const [servicesTotal, setServicesTotal] = useState(0);
  const [loadingServices, setLoadingServices] = useState(false);
  const [servicesError, setServicesError] = useState('');
  const [expandedServiceIds, setExpandedServiceIds] = useState<Record<string, boolean>>({});

  // Shared decision state (namespaced by target type to prevent cross-tab ID collisions)
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState('');
  const [conflictBanner, setConflictBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [audits, setAudits] = useState<AdminDecisionAudit[]>([]);

  // Request-sequence and abort guards prevent out-of-order responses or post-unmount updates
  const mountedRef = useRef(true);
  const providerSeqRef = useRef(0);
  const serviceSeqRef = useRef(0);
  const providerAbortRef = useRef<AbortController | null>(null);
  const serviceAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      providerAbortRef.current?.abort();
      serviceAbortRef.current?.abort();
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
        setProvidersError(copy.forbiddenError);
        return;
      }
      setProvidersError(error instanceof Error ? error.message : copy.loadProvidersError);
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
      const response = await adminApprovalApi.listServices(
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
        setServicesError(copy.forbiddenError);
        return;
      }
      setServicesError(error instanceof Error ? error.message : copy.loadServicesError);
    } finally {
      if (mountedRef.current && !controller.signal.aborted && seq === serviceSeqRef.current) {
        setLoadingServices(false);
      }
    }
  }, [isAdmin, servicePage, serviceStatus, serviceVisibility, onExpired]);

  useEffect(() => {
    if (!active) return;
    void loadProviders();
  }, [active, loadProviders]);

  useEffect(() => {
    if (!active) return;
    void loadServices();
  }, [active, loadServices]);

  const Wrapper = embedded ? 'div' : 'main';
  const wrapperClass = embedded ? 'admin-page' : 'planner-page admin-page';

  if (!isAdmin) {
    return (
      <Wrapper className={wrapperClass} aria-label={copy.deniedTitle}>
        <section className="admin-card">
          {embedded ? <h2>{copy.deniedTitle}</h2> : <h1>{copy.deniedTitle}</h1>}
          <p className="admin-error" role="alert">
            {copy.deniedBody}
          </p>
        </section>
      </Wrapper>
    );
  }

  async function submitProviderDecision(profile: AdminProviderProfile, action: ApprovalAction) {
    if (busyKey) return;
    setStatusBanner('');
    setConflictBanner('');
    setErrorBanner('');

    const key = targetKey('provider', profile.id);
    const trimmedReason = (reasons[key] ?? '').trim();
    if (action === 'REJECT' && !trimmedReason) {
      setErrorBanner(copy.rejectReasonRequired);
      return;
    }

    setBusyKey(key);
    try {
      const payload = trimmedReason
        ? { expectedVersion: profile.version, action, reason: trimmedReason }
        : { expectedVersion: profile.version, action };
      const result = await adminApprovalApi.decideProvider(profile.id, payload);
      if (!mountedRef.current) return;
      setAudits((prev) => [result.audit, ...prev]);
      setReasons((prev) => ({ ...prev, [key]: '' }));
      await loadProviders();
      if (!mountedRef.current) return;
      setStatusBanner(
        action === 'APPROVE'
          ? copy.providerApprovedSuccess(profile.businessName)
          : copy.providerRejectedSuccess(profile.businessName),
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
        await loadProviders();
        if (!mountedRef.current) return;
        setErrorBanner(error.message || copy.notFoundError);
        return;
      }
      if (error instanceof ApiFailure && error.status === 409) {
        await loadProviders();
        if (!mountedRef.current) return;
        const suffix =
          error.code === 'INVALID_STATE_TRANSITION'
            ? copy.invalidTransitionConflict
            : copy.staleConflict;
        setConflictBanner(error.message ? `${error.message} ${suffix}` : suffix);
        return;
      }
      setErrorBanner(error instanceof Error ? error.message : copy.submitError);
    } finally {
      if (mountedRef.current) setBusyKey(null);
    }
  }

  async function submitServiceDecision(listing: AdminServiceListing, action: ApprovalAction) {
    if (busyKey) return;
    setStatusBanner('');
    setConflictBanner('');
    setErrorBanner('');

    const key = targetKey('service', listing.id);
    const trimmedReason = (reasons[key] ?? '').trim();
    if (action === 'REJECT' && !trimmedReason) {
      setErrorBanner(copy.rejectReasonRequired);
      return;
    }

    setBusyKey(key);
    try {
      const payload = trimmedReason
        ? { expectedVersion: listing.version, action, reason: trimmedReason }
        : { expectedVersion: listing.version, action };
      const result = await adminApprovalApi.decideService(listing.id, payload);
      if (!mountedRef.current) return;
      setAudits((prev) => [result.audit, ...prev]);
      setReasons((prev) => ({ ...prev, [key]: '' }));
      await loadServices();
      if (!mountedRef.current) return;
      setStatusBanner(
        action === 'APPROVE'
          ? copy.serviceApprovedSuccess(listing.name, listing.visibility === 'HIDDEN')
          : copy.serviceRejectedSuccess(listing.name),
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
        const suffix =
          error.code === 'PARENT_PROFILE_NOT_APPROVED'
            ? copy.parentNotApprovedConflict
            : error.code === 'DISCOVERY_RECORD_ALREADY_LINKED'
              ? copy.discoveryAlreadyLinkedConflict
              : error.code === 'INVALID_STATE_TRANSITION'
                ? copy.invalidTransitionConflict
                : copy.staleConflict;
        setConflictBanner(error.message ? `${error.message} ${suffix}` : suffix);
        return;
      }
      setErrorBanner(error instanceof Error ? error.message : copy.submitError);
    } finally {
      if (mountedRef.current) setBusyKey(null);
    }
  }

  const pendingProvidersCount = providers.filter((item) => item.status === 'PENDING').length;
  const pendingServicesCount = services.filter((item) => item.status === 'PENDING').length;
  const providerTotalPages = Math.max(1, Math.ceil(providersTotal / PAGE_SIZE));
  const serviceTotalPages = Math.max(1, Math.ceil(servicesTotal / PAGE_SIZE));
  const anyBusy = busyKey !== null;

  return (
    <Wrapper className={wrapperClass} aria-label={copy.title}>
      <div className="admin-header">
        <div>
          {embedded ? <h2>{copy.title}</h2> : <h1>{copy.title}</h1>}
          <p className="admin-subtitle">{copy.subtitle}</p>
        </div>
        <div className="admin-header-actions">
          <button
            type="button"
            className="admin-btn-secondary"
            disabled={loadingProviders || loadingServices}
            onClick={() => {
              void loadProviders();
              void loadServices();
            }}
          >
            {loadingProviders || loadingServices ? copy.refreshing : copy.refresh}
          </button>
        </div>
      </div>

      <div className="admin-kpi-grid" aria-label="Approval counts">
        <div className="admin-kpi">
          <small>{copy.kpiProviders}</small>
          <strong>{providersTotal}</strong>
        </div>
        <div className="admin-kpi">
          <small>{copy.kpiPendingProviders}</small>
          <strong>{pendingProvidersCount}</strong>
        </div>
        <div className="admin-kpi">
          <small>{copy.kpiServices}</small>
          <strong>{servicesTotal}</strong>
        </div>
        <div className="admin-kpi">
          <small>{copy.kpiPendingServices}</small>
          <strong>{pendingServicesCount}</strong>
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

      <div className="admin-tabs" role="tablist" aria-label="Approval queues">
        <button
          type="button"
          role="tab"
          className="admin-tab"
          aria-selected={tab === 'providers'}
          onClick={() => setTab('providers')}
        >
          {copy.tabProviders} ({providersTotal})
        </button>
        <button
          type="button"
          role="tab"
          className="admin-tab"
          aria-selected={tab === 'services'}
          onClick={() => setTab('services')}
        >
          {copy.tabServices} ({servicesTotal})
        </button>
        <button
          type="button"
          role="tab"
          className="admin-tab"
          aria-selected={tab === 'history'}
          onClick={() => setTab('history')}
        >
          {copy.tabHistory} ({audits.length})
        </button>
      </div>

      {tab === 'providers' && (
        <section className="admin-card" aria-label={copy.tabProviders}>
          <div className="admin-card-toolbar">
            <h3>{copy.tabProviders}</h3>
            <label className="admin-filter-control">
              <span>{copy.filterStatus}</span>
              <select
                aria-label={`${copy.filterStatus} (${copy.tabProviders})`}
                value={providerStatus}
                onChange={(event) => {
                  setProviderPage(1);
                  setProviderStatus(event.target.value as ProviderQueueFilterStatus | '');
                }}
              >
                <option value="">{copy.allStatuses}</option>
                <option value="PENDING">PENDING</option>
                <option value="APPROVED">APPROVED</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </label>
          </div>

          {loadingProviders && providers.length === 0 && (
            <p className="admin-empty" role="status">
              {copy.loadingProviders}
            </p>
          )}

          {!loadingProviders && providersError && (
            <div className="admin-error" role="alert">
              <p>{providersError}</p>
              <button
                type="button"
                className="admin-btn-secondary"
                onClick={() => void loadProviders()}
              >
                {copy.retry}
              </button>
            </div>
          )}

          {!loadingProviders && !providersError && providers.length === 0 && (
            <p className="admin-empty">{copy.emptyProviders}</p>
          )}

          {!providersError && providers.length > 0 && (
            <ul className="admin-list">
              {providers.map((profile) => {
                const isExpanded = Boolean(expandedProviderIds[profile.id]);
                const canDecide = profile.status === 'PENDING';
                const key = targetKey('provider', profile.id);
                const isBusy = busyKey === key;
                const safePhotos = (profile.photoUrls ?? []).filter(isSafeHttpsPhotoUrl);

                return (
                  <li key={profile.id} className="admin-item">
                    <div className="admin-item-top">
                      <div>
                        <strong>{profile.businessName}</strong>
                      </div>
                      <div className="admin-badges">
                        <span
                          className={`admin-badge admin-badge--${profile.status.toLowerCase()}`}
                        >
                          {profile.status} · v{profile.version}
                        </span>
                      </div>
                    </div>

                    <p className="admin-item-meta">
                      {profile.address} · {profile.contactEmail}
                    </p>

                    <div className="admin-actions">
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedProviderIds((prev) => ({
                            ...prev,
                            [profile.id]: !prev[profile.id],
                          }))
                        }
                      >
                        {isExpanded ? copy.hideDetails : copy.details}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="admin-details-box">
                        <div>
                          <strong>{copy.addressLabel}:</strong> {profile.address}
                        </div>
                        <div>
                          <strong>{copy.emailLabel}:</strong> {profile.contactEmail}
                        </div>
                        {profile.websiteUrl && (
                          <div>
                            <strong>{copy.websiteLabel}:</strong> {profile.websiteUrl}
                          </div>
                        )}
                        {profile.phone && (
                          <div>
                            <strong>{copy.phoneLabel}:</strong> {profile.phone}
                          </div>
                        )}
                        {profile.lastDecisionReason && (
                          <div>
                            <strong>{copy.lastDecisionLabel}:</strong> {profile.lastDecisionReason}
                          </div>
                        )}
                        {safePhotos.length > 0 && (
                          <div className="admin-photos">
                            {safePhotos.map((url) => (
                              <img key={url} src={url} alt={profile.businessName} />
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {canDecide ? (
                      <>
                        <label
                          className="admin-reason-field"
                          htmlFor={`admin-prov-reason-${profile.id}`}
                        >
                          <span>{copy.reasonLabel}</span>
                          <input
                            id={`admin-prov-reason-${profile.id}`}
                            maxLength={1000}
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
                        <div className="admin-actions">
                          <button
                            type="button"
                            className="admin-btn-primary"
                            disabled={anyBusy}
                            onClick={() => void submitProviderDecision(profile, 'APPROVE')}
                          >
                            {isBusy ? copy.saving : copy.approve}
                          </button>
                          <button
                            type="button"
                            className="admin-btn-danger"
                            disabled={anyBusy}
                            onClick={() => void submitProviderDecision(profile, 'REJECT')}
                          >
                            {isBusy ? copy.saving : copy.reject}
                          </button>
                        </div>
                      </>
                    ) : (
                      <p className="admin-item-meta">{copy.nonPendingProfileNote}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="admin-pagination">
            <span>{copy.pageSummary(providerPage, providerTotalPages, providersTotal)}</span>
            <div className="admin-actions">
              <button
                type="button"
                className="admin-btn-secondary"
                disabled={providerPage <= 1 || loadingProviders}
                onClick={() => setProviderPage((p) => Math.max(1, p - 1))}
              >
                {copy.prev}
              </button>
              <button
                type="button"
                className="admin-btn-secondary"
                disabled={providerPage >= providerTotalPages || loadingProviders}
                onClick={() => setProviderPage((p) => p + 1)}
              >
                {copy.next}
              </button>
            </div>
          </div>
        </section>
      )}

      {tab === 'services' && (
        <section className="admin-card" aria-label={copy.tabServices}>
          <div className="admin-card-toolbar">
            <h3>{copy.tabServices}</h3>
            <div className="admin-filter-group">
              <label className="admin-filter-control">
                <span>{copy.filterStatus}</span>
                <select
                  aria-label={`${copy.filterStatus} (${copy.tabServices})`}
                  value={serviceStatus}
                  onChange={(event) => {
                    setServicePage(1);
                    setServiceStatus(event.target.value as ServiceQueueFilterStatus | '');
                  }}
                >
                  <option value="">{copy.allStatuses}</option>
                  <option value="PENDING">PENDING</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="REJECTED">REJECTED</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
              </label>
              <label className="admin-filter-control">
                <span>{copy.filterVisibility}</span>
                <select
                  aria-label={`${copy.filterVisibility} (${copy.tabServices})`}
                  value={serviceVisibility}
                  onChange={(event) => {
                    setServicePage(1);
                    setServiceVisibility(event.target.value as ServiceVisibility | '');
                  }}
                >
                  <option value="">{copy.allStatuses}</option>
                  <option value="VISIBLE">VISIBLE</option>
                  <option value="HIDDEN">HIDDEN</option>
                </select>
              </label>
            </div>
          </div>

          {loadingServices && services.length === 0 && (
            <p className="admin-empty" role="status">
              {copy.loadingServices}
            </p>
          )}

          {!loadingServices && servicesError && (
            <div className="admin-error" role="alert">
              <p>{servicesError}</p>
              <button
                type="button"
                className="admin-btn-secondary"
                onClick={() => void loadServices()}
              >
                {copy.retry}
              </button>
            </div>
          )}

          {!loadingServices && !servicesError && services.length === 0 && (
            <p className="admin-empty">{copy.emptyServices}</p>
          )}

          {!servicesError && services.length > 0 && (
            <ul className="admin-list">
              {services.map((listing) => {
                const isExpanded = Boolean(expandedServiceIds[listing.id]);
                const canDecide = listing.status === 'PENDING';
                const key = targetKey('service', listing.id);
                const isBusy = busyKey === key;
                const safePhotos = (listing.photoUrls ?? []).filter(isSafeHttpsPhotoUrl);

                return (
                  <li key={listing.id} className="admin-item">
                    <div className="admin-item-top">
                      <div>
                        <strong>{listing.name}</strong> ·{' '}
                        <span>{listing.kind === 'RESTAURANT' ? copy.restaurant : copy.hotel}</span>
                      </div>
                      <div className="admin-badges">
                        <span
                          className={`admin-badge admin-badge--${listing.status.toLowerCase()}`}
                        >
                          {listing.status} · v{listing.version}
                        </span>
                        <span
                          className={`admin-badge admin-badge--${listing.visibility.toLowerCase()}`}
                        >
                          {listing.visibility}
                        </span>
                        {listing.providerProfileStatus && (
                          <span
                            className={`admin-badge admin-badge--${listing.providerProfileStatus.toLowerCase()}`}
                          >
                            Provider: {listing.providerProfileStatus}
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="admin-item-meta">
                      {listing.region} · {listing.address}
                    </p>

                    {canDecide &&
                      listing.providerProfileStatus &&
                      listing.providerProfileStatus !== 'APPROVED' && (
                        <p className="admin-notice">
                          {copy.parentPendingNote(listing.providerProfileStatus)}
                        </p>
                      )}

                    {canDecide && listing.visibility === 'HIDDEN' && (
                      <p className="admin-notice">{copy.hiddenReapprovalNote}</p>
                    )}

                    <div className="admin-actions">
                      <button
                        type="button"
                        className="admin-btn-secondary"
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
                      <div className="admin-details-box">
                        <p className="admin-item-content">{listing.description}</p>
                        <div>
                          <strong>{copy.addressLabel}:</strong> {listing.address}
                        </div>
                        <div>
                          <strong>{copy.providerIdLabel}:</strong> {listing.providerProfileId}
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
                          <div className="admin-photos">
                            {safePhotos.map((url) => (
                              <img key={url} src={url} alt={listing.name} />
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {canDecide ? (
                      <>
                        <label
                          className="admin-reason-field"
                          htmlFor={`admin-svc-reason-${listing.id}`}
                        >
                          <span>{copy.reasonLabel}</span>
                          <input
                            id={`admin-svc-reason-${listing.id}`}
                            maxLength={1000}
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
                        <div className="admin-actions">
                          <button
                            type="button"
                            className="admin-btn-primary"
                            disabled={anyBusy}
                            onClick={() => void submitServiceDecision(listing, 'APPROVE')}
                          >
                            {isBusy ? copy.saving : copy.approve}
                          </button>
                          <button
                            type="button"
                            className="admin-btn-danger"
                            disabled={anyBusy}
                            onClick={() => void submitServiceDecision(listing, 'REJECT')}
                          >
                            {isBusy ? copy.saving : copy.reject}
                          </button>
                        </div>
                      </>
                    ) : (
                      <p className="admin-item-meta">{copy.nonPendingServiceNote}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="admin-pagination">
            <span>{copy.pageSummary(servicePage, serviceTotalPages, servicesTotal)}</span>
            <div className="admin-actions">
              <button
                type="button"
                className="admin-btn-secondary"
                disabled={servicePage <= 1 || loadingServices}
                onClick={() => setServicePage((p) => Math.max(1, p - 1))}
              >
                {copy.prev}
              </button>
              <button
                type="button"
                className="admin-btn-secondary"
                disabled={servicePage >= serviceTotalPages || loadingServices}
                onClick={() => setServicePage((p) => p + 1)}
              >
                {copy.next}
              </button>
            </div>
          </div>
        </section>
      )}

      {tab === 'history' && (
        <section className="admin-card" aria-label={copy.tabHistory}>
          <h3>{copy.tabHistory}</h3>
          {audits.length === 0 ? (
            <p className="admin-empty">{copy.emptyHistory}</p>
          ) : (
            <ul className="admin-audit-list">
              {audits.map((audit) => (
                <li key={audit.id} className="admin-audit-item">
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
