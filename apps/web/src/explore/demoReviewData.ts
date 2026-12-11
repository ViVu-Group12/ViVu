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
