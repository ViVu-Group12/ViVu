import { api, post } from '../api';

export type ListingStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'ARCHIVED';
export type ListingQueueFilterStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ARCHIVED';
export type ModerationVisibility = 'VISIBLE' | 'HIDDEN';
export type ModerationAction = 'HIDE' | 'RESTORE';

export type ModerationMenuItem = {
  name: string;
  priceVnd: number;
};

export type ModerationListing = {
  id: string;
  providerProfileId: string;
  discoveryRecordId: string | null;
  name: string;
  kind: 'RESTAURANT' | 'HOTEL';
  region: string;
  address: string;
  description: string;
  websiteUrl: string | null;
  phone: string | null;
  status: ListingStatus;
  visibility: ModerationVisibility;
  version: number;
  lastDecisionReason: string | null;
  updatedAt: string;
  menuItems?: ModerationMenuItem[];
  indicativeNightlyPriceVnd?: number;
  photoUrls?: string[];
};

export type ModerationReview = {
  id: string;
  recordId: string;
  rating: number;
  content: string;
  visibility: ModerationVisibility;
  version: number;
};

export type ListingQueuePage = {
  items: ModerationListing[];
  page: number;
  total: number;
};

export type ReviewQueuePage = {
  items: ModerationReview[];
  page: number;
  total: number;
};

export type ModerationDecisionInput = {
  expectedVersion: number;
  action: ModerationAction;
  reason: string;
};

export type ModerationDecisionAudit = {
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

export type ModerationDecisionResult = {
  targetId: string;
  version: number;
  audit: ModerationDecisionAudit;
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

export const moderationApi = {
  listServices: (params: { page?: number; pageSize?: number; status?: ListingQueueFilterStatus }) =>
    api<ListingQueuePage>(`/v1/admin/services${buildQuery(params)}`),

  listReviews: (params: { page?: number; pageSize?: number; status?: ModerationVisibility }) =>
    api<ReviewQueuePage>(`/v1/admin/reviews${buildQuery(params)}`),

  moderateService: (serviceId: string, body: ModerationDecisionInput) =>
    post<ModerationDecisionResult>(
      `/v1/admin/services/${encodeURIComponent(serviceId)}/moderation`,
      body,
    ),

  moderateReview: (reviewId: string, body: ModerationDecisionInput) =>
    post<ModerationDecisionResult>(
      `/v1/admin/reviews/${encodeURIComponent(reviewId)}/moderation`,
      body,
    ),
};
