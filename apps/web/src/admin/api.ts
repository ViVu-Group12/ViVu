import { api, post } from '../api';

export type ProviderProfileStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type ProviderQueueFilterStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ServiceListingStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'ARCHIVED';
export type ServiceQueueFilterStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ARCHIVED';
export type ServiceVisibility = 'VISIBLE' | 'HIDDEN';
export type ApprovalAction = 'APPROVE' | 'REJECT';

export type AdminListingMenuItem = {
  name: string;
  priceVnd: number;
};

export type AdminProviderProfile = {
  id: string;
  ownerUserId: string;
  businessName: string;
  address: string;
  contactEmail: string;
  websiteUrl: string | null;
  phone: string | null;
  status: ProviderProfileStatus;
  version: number;
  lastDecisionReason: string | null;
  updatedAt: string;
  photoUrls: string[];
};

export type AdminServiceListing = {
  id: string;
  providerProfileId: string;
  providerProfileStatus?: ProviderProfileStatus;
  discoveryRecordId: string | null;
  name: string;
  kind: 'RESTAURANT' | 'HOTEL';
  region: string;
  address: string;
  description: string;
  websiteUrl: string | null;
  phone: string | null;
  status: ServiceListingStatus;
  visibility: ServiceVisibility;
  version: number;
  lastDecisionReason: string | null;
  updatedAt: string;
  menuItems?: AdminListingMenuItem[];
  indicativeNightlyPriceVnd?: number;
  photoUrls: string[];
};

export type ProfileQueuePage = {
  items: AdminProviderProfile[];
  page: number;
  total: number;
};

export type ServiceQueuePage = {
  items: AdminServiceListing[];
  page: number;
  total: number;
};

export type ApprovalDecisionInput = {
  expectedVersion: number;
  action: ApprovalAction;
  reason?: string;
};

export type AdminDecisionAudit = {
  id: string;
  actorUserId: string;
  targetType: 'PROFILE' | 'LISTING' | 'REVIEW';
  targetId: string;
  targetVersion: number;
  action: 'APPROVE' | 'REJECT' | 'HIDE' | 'RESTORE';
  reason: string | null;
  decidedAt: string;
  previousState: string;
  resultingState: string;
};

export type ApprovalDecisionResult = {
  targetId: string;
  version: number;
  audit: AdminDecisionAudit;
};

function buildQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : '';
}

export function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)} VND`;
}

export function isSafeHttpsPhotoUrl(url: string): boolean {
  if (!url.startsWith('https://')) return false;
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

export const adminApprovalApi = {
  listProviders: (
    params: { page?: number; pageSize?: number; status?: ProviderQueueFilterStatus },
    options?: { signal?: AbortSignal },
  ) => api<ProfileQueuePage>(`/admin/providers${buildQuery(params)}`, options),

  decideProvider: (profileId: string, body: ApprovalDecisionInput) =>
    post<ApprovalDecisionResult>(
      `/admin/providers/${encodeURIComponent(profileId)}/decisions`,
      body,
    ),

  listServices: (
    params: {
      page?: number;
      pageSize?: number;
      status?: ServiceQueueFilterStatus;
      visibility?: ServiceVisibility;
    },
    options?: { signal?: AbortSignal },
  ) => api<ServiceQueuePage>(`/admin/services${buildQuery(params)}`, options),

  decideService: (serviceId: string, body: ApprovalDecisionInput) =>
    post<ApprovalDecisionResult>(
      `/admin/services/${encodeURIComponent(serviceId)}/decisions`,
      body,
    ),
};
