import { api, del, patch, post } from '../api';
import type { User } from '../api';
import type {
  ApprovalDecision,
  BudgetUpdate,
  DecisionResult,
  Expense,
  ExpenseWrite,
  Invitation,
  InvitationAccept,
  InvitationCreate,
  MemberUpdate,
  ModerationDecision,
  ProfileDraft,
  ProfileEdit,
  ProfilePage,
  ProviderProfile,
  PublicReview,
  PublicReviewPage,
  ReviewEvidenceUpload,
  ReviewPage,
  ReviewSubmission,
  ReviewSummary,
  ServiceDraft,
  ServiceEdit,
  ServiceListing,
  ServicePage,
  TripBalance,
  TripMember,
  VersionInput,
} from './types';

export type WorkspaceId = 'trips' | 'reviews' | 'provider' | 'admin';

export type WorkspaceAccess = {
  trips: boolean;
  reviews: boolean;
  provider: boolean;
  admin: boolean;
};

export function resolveWorkspaceAccess(user: User): WorkspaceAccess {
  const caps = user.capabilities;
  return {
    trips: caps?.canManageTrips ?? true,
    reviews: true,
    provider: caps?.canAccessProviderWorkspace ?? true,
    admin: caps?.canAccessAdminDashboard ?? user.role === 'ADMIN',
  };
}

export function formatRoleLabel(role: User['role']): string {
  if (role === 'ADMIN') return 'Admin';
  if (role === 'PROVIDER') return 'Provider';
  return 'Traveler';
}

export function formatVnd(amount: string | number): string {
  const numeric = typeof amount === 'number' ? amount : Number(amount);
  if (!Number.isFinite(numeric)) return `${amount} VND`;
  return `${new Intl.NumberFormat('vi-VN').format(numeric)} VND`;
}

function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : '';
}

export const collaborationApi = {
  createInvitation: (tripId: string, body: InvitationCreate) =>
    post<Invitation>(`/v1/trips/${encodeURIComponent(tripId)}/invitations`, body),
  revokeInvitation: (tripId: string, inviteId: string) =>
    del(`/v1/trips/${encodeURIComponent(tripId)}/invitations/${encodeURIComponent(inviteId)}`),
  acceptInvitation: (body: InvitationAccept) => post<TripMember>('/v1/invitations/accept', body),
  updateMemberRole: (tripId: string, memberId: string, body: MemberUpdate) =>
    patch<TripMember>(
      `/v1/trips/${encodeURIComponent(tripId)}/members/${encodeURIComponent(memberId)}`,
      body,
    ),
  deactivateMember: (tripId: string, memberId: string) =>
    del(`/v1/trips/${encodeURIComponent(tripId)}/members/${encodeURIComponent(memberId)}`),
};

export const budgetApi = {
  updateBudget: (tripId: string, body: BudgetUpdate) =>
    patch<{ budget: string }>(`/v1/trips/${encodeURIComponent(tripId)}/budget`, body),
  listExpenses: (tripId: string) =>
    api<{ items?: Expense[] } | Expense[]>(`/v1/trips/${encodeURIComponent(tripId)}/expenses`),
  createExpense: (tripId: string, body: ExpenseWrite) =>
    post<Expense>(`/v1/trips/${encodeURIComponent(tripId)}/expenses`, body),
  updateExpense: (tripId: string, expenseId: string, body: ExpenseWrite) =>
    patch<Expense>(
      `/v1/trips/${encodeURIComponent(tripId)}/expenses/${encodeURIComponent(expenseId)}`,
      body,
    ),
  deleteExpense: (tripId: string, expenseId: string) =>
    del(`/v1/trips/${encodeURIComponent(tripId)}/expenses/${encodeURIComponent(expenseId)}`),
  getBalances: (tripId: string) =>
    api<{ items?: TripBalance[] } | TripBalance[]>(
      `/v1/trips/${encodeURIComponent(tripId)}/balances`,
    ),
};

export const reviewsApi = {
  uploadEvidence: (recordId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api<ReviewEvidenceUpload>(
      `/v1/discovery/${encodeURIComponent(recordId)}/review-evidence`,
      { method: 'POST', body: formData },
    );
  },
  submitReview: (recordId: string, body: ReviewSubmission) =>
    post<PublicReview>(`/v1/discovery/${encodeURIComponent(recordId)}/reviews`, body),
  listReviews: (recordId: string) =>
    api<PublicReviewPage>(`/v1/discovery/${encodeURIComponent(recordId)}/reviews`),
  getSummary: (recordId: string) =>
    api<ReviewSummary>(`/v1/discovery/${encodeURIComponent(recordId)}/review-summary`),
};

export const providerApi = {
  getProfile: () => api<ProviderProfile>('/providers/profile'),
  createProfile: (body: ProfileDraft) => post<ProviderProfile>('/providers/profile', body),
  updateProfile: (body: ProfileEdit) => patch<ProviderProfile>('/providers/profile', body),
  submitProfile: (body: VersionInput) =>
    post<ProviderProfile>('/providers/profile/submission', body),
  listServices: (page?: number) => api<ServicePage>(`/providers/services${queryString({ page })}`),
  createService: (body: ServiceDraft) => post<ServiceListing>('/providers/services', body),
  getService: (serviceId: string) =>
    api<ServiceListing>(`/providers/services/${encodeURIComponent(serviceId)}`),
  updateService: (serviceId: string, body: ServiceEdit) =>
    patch<ServiceListing>(`/providers/services/${encodeURIComponent(serviceId)}`, body),
  submitService: (serviceId: string, body: VersionInput) =>
    post<ServiceListing>(`/providers/services/${encodeURIComponent(serviceId)}/submission`, body),
  archiveService: (serviceId: string, body: VersionInput) =>
    post<ServiceListing>(`/providers/services/${encodeURIComponent(serviceId)}/archive`, body),
};

export const adminApi = {
  listProviders: (params: { status?: string; page?: number } = {}) =>
    api<ProfilePage>(`/admin/providers${queryString(params)}`),
  decideProvider: (profileId: string, body: ApprovalDecision) =>
    post<DecisionResult>(`/admin/providers/${encodeURIComponent(profileId)}/decisions`, body),
  listServices: (params: { status?: string; visibility?: string; page?: number } = {}) =>
    api<ServicePage>(`/admin/services${queryString(params)}`),
  decideService: (serviceId: string, body: ApprovalDecision) =>
    post<DecisionResult>(`/admin/services/${encodeURIComponent(serviceId)}/decisions`, body),
  moderateService: (serviceId: string, body: ModerationDecision) =>
    post<DecisionResult>(`/admin/services/${encodeURIComponent(serviceId)}/moderation`, body),
  listReviews: (params: { visibility?: string; page?: number } = {}) =>
    api<ReviewPage>(`/admin/reviews${queryString(params)}`),
  moderateReview: (reviewId: string, body: ModerationDecision) =>
    post<DecisionResult>(`/admin/reviews/${encodeURIComponent(reviewId)}/moderation`, body),
};
