// Sprint 3 domain types aligned with OpenAPI contracts in PR #51.

export type TripMemberRole = 'OWNER' | 'EDITOR' | 'VIEWER';
export type InvitationRole = 'EDITOR' | 'VIEWER';
export type TripMemberStatus = 'ACTIVE' | 'INACTIVE';

export type Invitation = {
  id: string;
  tripId: string;
  email: string;
  role: InvitationRole;
  expiresAt: string;
  invitationUrl?: string;
};

export type InvitationCreate = {
  email: string;
  role: InvitationRole;
};

export type InvitationAccept = {
  token: string;
};

export type TripMember = {
  id: string;
  tripId: string;
  userId: string;
  role: TripMemberRole;
  status: TripMemberStatus;
  displayName?: string;
  email?: string;
};

export type MemberUpdate = {
  role: InvitationRole;
};

export type ExpenseShare = {
  memberId: string;
  amount: string;
};

export type Expense = {
  id: string;
  tripId: string;
  payerMemberId: string;
  amount: string;
  description?: string;
  incurredOn?: string;
  shares: ExpenseShare[];
};

export type ExpenseWrite = {
  amount: string;
  description: string;
  payerMemberId: string;
  participantMemberIds: string[];
  incurredOn: string;
};

export type BudgetUpdate = {
  budget: string;
};

export type TripBalance = {
  memberId: string;
  paid: string;
  allocated: string;
  balance: string;
};

export type ReviewSubmission = {
  rating: number;
  content: string;
  evidenceIds?: string[];
};

export type PublicReview = {
  id: string;
  rating: number;
  content: string;
  submittedAt?: string;
};

export type PublicReviewPage = {
  reviews: PublicReview[];
  count: number;
  averageRating: number | null;
};

export type ReviewEvidenceUpload = {
  id: string;
  fileName?: string;
};

export type ClaimPolarity = 'POSITIVE' | 'NEGATIVE' | 'MIXED';

export type ReviewReference = {
  reviewId: string;
  excerpt?: string;
  reviewDate?: string;
  sourceUrl?: string;
};

export type ReviewClaim = {
  text: string;
  aspect: string;
  polarity: ClaimPolarity;
  importanceRationale?: string;
  sourceReviewIds: string[];
  sourceReferences: ReviewReference[];
};

export type ReviewSummaryStatus = 'AVAILABLE' | 'NO_REVIEWS' | 'UNAVAILABLE';

export type ReviewSummary = {
  recordId: string;
  status: ReviewSummaryStatus;
  overview: ReviewClaim[];
  pros: ReviewClaim[];
  cons: ReviewClaim[];
  notableDetails: ReviewClaim[];
  analyzedDistinctReviews: number;
  coverageDescription: string;
  evidenceVersion: string;
  generatedAt?: string;
};

export type ProviderProfileStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type ServiceKind = 'RESTAURANT' | 'HOTEL';
export type ServiceListingStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'ARCHIVED';
export type ContentVisibility = 'VISIBLE' | 'HIDDEN';

export type MenuItem = {
  name: string;
  priceVnd: number;
};

export type ProfileDraft = {
  businessName: string;
  address: string;
  contactEmail: string;
  websiteUrl?: string;
  phone?: string;
  photoUrls?: string[];
};

export type ProfileEdit = ProfileDraft & {
  expectedVersion: number;
};

export type ProviderProfile = {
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
  photoUrls?: string[];
};

export type ServiceDraft = {
  name: string;
  kind: ServiceKind;
  region: string;
  address: string;
  description: string;
  websiteUrl?: string;
  phone?: string;
  menuItems?: MenuItem[];
  indicativeNightlyPriceVnd?: number;
  photoUrls?: string[];
};

export type ServiceEdit = ServiceDraft & {
  expectedVersion: number;
};

export type VersionInput = {
  expectedVersion: number;
};

export type ServiceListing = {
  id: string;
  providerProfileId: string;
  discoveryRecordId: string | null;
  name: string;
  kind: ServiceKind;
  region: string;
  address: string;
  description: string;
  websiteUrl: string | null;
  phone: string | null;
  status: ServiceListingStatus;
  visibility: ContentVisibility;
  version: number;
  lastDecisionReason: string | null;
  updatedAt: string;
  menuItems?: MenuItem[];
  indicativeNightlyPriceVnd?: number;
  photoUrls?: string[];
};

export type ServicePage = {
  items: ServiceListing[];
  page: number;
  total: number;
};

export type ProfilePage = {
  items: ProviderProfile[];
  page: number;
  total: number;
};

export type AuditTargetType = 'PROFILE' | 'LISTING' | 'REVIEW';
export type AuditAction = 'APPROVE' | 'REJECT' | 'HIDE' | 'RESTORE';

export type DecisionAudit = {
  id: string;
  actorUserId: string;
  targetType: AuditTargetType;
  targetId: string;
  targetVersion: number;
  action: AuditAction;
  reason: string | null;
  decidedAt: string;
  previousState: string;
  resultingState: string;
};

export type ApprovalDecision = {
  expectedVersion: number;
  action: 'APPROVE' | 'REJECT';
  reason?: string;
};

export type ModerationDecision = {
  expectedVersion: number;
  action: 'HIDE' | 'RESTORE';
  reason: string;
};

export type DecisionResult = {
  targetId: string;
  version: number;
  audit: DecisionAudit;
};

export type ModerationReview = {
  id: string;
  recordId: string;
  rating: number;
  content: string;
  visibility: ContentVisibility;
  version: number;
};

export type ReviewPage = {
  items: ModerationReview[];
  page: number;
  total: number;
};

export type ItineraryProposal = {
  id: string;
  tripId: string;
  placeName: string;
  proposedDate?: string;
  note?: string;
  proposedByMemberId: string;
  approvedByMemberIds: string[];
  addedToItinerary: boolean;
  addedAt?: string;
};
