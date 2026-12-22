export type EvidenceKind = 'RECEIPT' | 'PHOTO';

export type ReviewSubmission = {
  rating: number;
  content: string;
  evidenceIds?: string[];
  publicEvidenceIds?: string[];
};

export type SubmitReviewResult = {
  reviewId: string;
  submissionStatus: 'SUBMITTED';
  publicationState?: string;
};

export type PublicReviewAttachment = {
  id: string;
  kind: EvidenceKind;
  contentType: string;
  url: string;
};

export type PublicReview = {
  id: string;
  rating: number;
  content: string;
  submittedAt?: string;
  attachments?: PublicReviewAttachment[];
};

export type PublicReviewPage = {
  reviews: PublicReview[];
  count: number;
  averageRating: number | null;
};

export type ReviewEvidenceUpload = {
  evidenceId: string;
  uploadStatus: 'COMPLETE';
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
