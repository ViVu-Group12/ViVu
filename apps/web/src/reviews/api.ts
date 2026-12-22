import { api } from '../api';
import type {
  EvidenceKind,
  PublicReview,
  PublicReviewPage,
  ReviewEvidenceUpload,
  ReviewSubmission,
  ReviewSummary,
  SubmitReviewResult,
} from '../sprint3/types';

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `rev-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export async function listPlaceReviews(recordId: string): Promise<PublicReviewPage> {
  const data = await api<Partial<PublicReviewPage>>(
    `/discovery/${encodeURIComponent(recordId)}/reviews`,
  );
  const reviews: PublicReview[] = Array.isArray(data?.reviews)
    ? data.reviews
        .filter(
          (item): item is PublicReview =>
            Boolean(item) &&
            typeof item.id === 'string' &&
            typeof item.rating === 'number' &&
            typeof item.content === 'string',
        )
        .map((item) => ({
          id: item.id,
          rating: item.rating,
          content: item.content,
          ...(typeof item.submittedAt === 'string' ? { submittedAt: item.submittedAt } : {}),
          ...(Array.isArray(item.attachments) && item.attachments.length > 0
            ? { attachments: item.attachments }
            : {}),
        }))
    : [];
  const count = typeof data?.count === 'number' ? data.count : reviews.length;
  const averageRating =
    typeof data?.averageRating === 'number' && count > 0 ? data.averageRating : null;
  return { reviews, count, averageRating };
}

export async function uploadReviewEvidence(
  recordId: string,
  file: File,
  kind: EvidenceKind,
): Promise<ReviewEvidenceUpload> {
  const formData = new FormData();
  formData.append('kind', kind);
  formData.append('file', file);

  const uploaded = await api<{ evidenceId: string; uploadStatus: 'COMPLETE' }>(
    `/discovery/${encodeURIComponent(recordId)}/review-evidence`,
    {
      method: 'POST',
      body: formData,
    },
  );
  return {
    evidenceId: uploaded.evidenceId,
    uploadStatus: uploaded.uploadStatus,
    fileName: file.name,
  };
}

export async function submitPlaceReview(
  recordId: string,
  payload: ReviewSubmission,
  idempotencyKey: string,
): Promise<SubmitReviewResult> {
  return api<SubmitReviewResult>(`/discovery/${encodeURIComponent(recordId)}/reviews`, {
    method: 'POST',
    headers: {
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify(payload),
  });
}

export async function getPlaceReviewSummary(recordId: string): Promise<ReviewSummary> {
  return api<ReviewSummary>(`/discovery/${encodeURIComponent(recordId)}/review-summary`);
}

export const reviewsApi = {
  listReviews: listPlaceReviews,
  uploadEvidence: uploadReviewEvidence,
  submitReview: submitPlaceReview,
  getSummary: getPlaceReviewSummary,
};
