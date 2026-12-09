import type {
  Expense,
  ItineraryProposal,
  ModerationReview,
  ProviderProfile,
  PublicReviewPage,
  ReviewSummary,
  ServiceListing,
  TripBalance,
  TripMember,
} from './types';

// Contract-shaped fixtures for local UI development while backend endpoints are pending.
// Replace with live API responses before final acceptance.

export const fixtureTripMembers: TripMember[] = [
  {
    id: 'mem-owner-1',
    tripId: 'trip-1',
    userId: 'user-1',
    role: 'OWNER',
    status: 'ACTIVE',
    displayName: 'Minh Anh',
    email: 'minh.anh@example.com',
  },
  {
    id: 'mem-editor-2',
    tripId: 'trip-1',
    userId: 'user-2',
    role: 'EDITOR',
    status: 'ACTIVE',
    displayName: 'Quoc Bao',
    email: 'quoc.bao@example.com',
  },
  {
    id: 'mem-viewer-3',
    tripId: 'trip-1',
    userId: 'user-3',
    role: 'VIEWER',
    status: 'ACTIVE',
    displayName: 'Thu Ha',
    email: 'thu.ha@example.com',
  },
];

export const fixtureItineraryProposals: ItineraryProposal[] = [
  {
    id: 'prop-1',
    tripId: 'trip-1',
    placeName: 'Chùa Cầu Hội An',
    proposedDate: '2026-12-11',
    note: 'Đi buổi sáng để tránh đông người.',
    proposedByMemberId: 'mem-editor-2',
    approvedByMemberIds: ['mem-editor-2'],
    addedToItinerary: false,
  },
];

export const fixtureTripExpenses: Expense[] = [
  {
    id: 'exp-1',
    tripId: 'trip-1',
    payerMemberId: 'mem-owner-1',
    amount: '900000',
    description: 'Bữa tối đặc sản Đà Nẵng',
    incurredOn: '2026-12-10',
    shares: [
      { memberId: 'mem-owner-1', amount: '300000' },
      { memberId: 'mem-editor-2', amount: '300000' },
      { memberId: 'mem-viewer-3', amount: '300000' },
    ],
  },
];

export const fixtureTripBalances: TripBalance[] = [
  { memberId: 'mem-owner-1', paid: '900000', allocated: '300000', balance: '600000' },
  { memberId: 'mem-editor-2', paid: '0', allocated: '300000', balance: '-300000' },
  { memberId: 'mem-viewer-3', paid: '0', allocated: '300000', balance: '-300000' },
];

export const fixturePublicReviews: PublicReviewPage = {
  count: 2,
  averageRating: 4.5,
  reviews: [
    {
      id: 'rev-1',
      rating: 5,
      content: 'Phở nước dùng thanh, phục vụ nhanh và niêm yết giá rõ ràng.',
      submittedAt: '2026-12-01T08:00:00Z',
    },
    {
      id: 'rev-2',
      rating: 4,
      content: 'Đồ ăn ngon nhưng giờ trưa khá đông, nên đi sớm.',
      submittedAt: '2026-12-03T11:30:00Z',
    },
  ],
};

export const fixtureReviewSummary: ReviewSummary = {
  recordId: 'rec-pho-1',
  status: 'AVAILABLE',
  overview: [
    {
      text: 'Khách đánh giá cao hương vị và mức giá minh bạch, lưu ý đông khách vào giờ cao điểm.',
      aspect: 'overall',
      polarity: 'MIXED',
      sourceReviewIds: ['rev-1', 'rev-2'],
      sourceReferences: [
        { reviewId: 'rev-1', excerpt: 'Phở nước dùng thanh, niêm yết giá rõ ràng.' },
        { reviewId: 'rev-2', excerpt: 'Giờ trưa khá đông, nên đi sớm.' },
      ],
    },
  ],
  pros: [
    {
      text: 'Nước dùng thanh, phục vụ nhanh.',
      aspect: 'food',
      polarity: 'POSITIVE',
      sourceReviewIds: ['rev-1'],
      sourceReferences: [{ reviewId: 'rev-1', excerpt: 'Phở nước dùng thanh, phục vụ nhanh' }],
    },
  ],
  cons: [
    {
      text: 'Đông khách vào giờ ăn trưa.',
      aspect: 'crowd',
      polarity: 'NEGATIVE',
      sourceReviewIds: ['rev-2'],
      sourceReferences: [{ reviewId: 'rev-2', excerpt: 'giờ trưa khá đông' }],
    },
  ],
  notableDetails: [],
  analyzedDistinctReviews: 2,
  coverageDescription: 'Based on 2 eligible public reviews.',
  evidenceVersion: 'v1',
  generatedAt: '2026-12-04T09:00:00Z',
};

export const fixtureProviderProfile: ProviderProfile = {
  id: 'prof-1',
  ownerUserId: 'user-provider-1',
  businessName: 'Bếp Nhà Hội An',
  address: '45 Trần Phú, Hội An, Quảng Nam',
  contactEmail: 'contact@bepnhahoian.example.com',
  websiteUrl: 'https://bepnhahoian.example.com',
  phone: '+84 235 386 1234',
  status: 'PENDING',
  version: 1,
  lastDecisionReason: null,
  updatedAt: '2026-12-04T10:00:00Z',
  photoUrls: [],
};

export const fixtureServiceListings: ServiceListing[] = [
  {
    id: 'svc-1',
    providerProfileId: 'prof-1',
    discoveryRecordId: null,
    name: 'Quán Cao Lầu Bếp Nhà',
    kind: 'RESTAURANT',
    region: 'Quảng Nam',
    address: '45 Trần Phú, Hội An, Quảng Nam',
    description: 'Phục vụ cao lầu, mì Quảng và các món địa phương.',
    websiteUrl: 'https://bepnhahoian.example.com',
    phone: '+84 235 386 1234',
    status: 'PENDING',
    visibility: 'VISIBLE',
    version: 1,
    lastDecisionReason: null,
    updatedAt: '2026-12-04T10:15:00Z',
    menuItems: [
      { name: 'Cao lầu đặc biệt', priceVnd: 55000 },
      { name: 'Mì Quảng gà', priceVnd: 50000 },
    ],
    photoUrls: [],
  },
];

export const fixtureModerationReviews: ModerationReview[] = [
  {
    id: 'rev-1',
    recordId: 'rec-pho-1',
    rating: 5,
    content: 'Phở nước dùng thanh, phục vụ nhanh và niêm yết giá rõ ràng.',
    visibility: 'VISIBLE',
    version: 1,
  },
];
