import { api, ApiFailure } from '../api';

export type EvidenceKind = 'PHOTO';

export type PublicReviewPhoto = {
  id: string;
  url: string;
};

export type PublicReviewItem = {
  id: string;
  rating: number;
  content: string;
  submittedAt: string;
  photos: PublicReviewPhoto[];
};

export type PublicReviewPage = {
  reviews: PublicReviewItem[];
  count: number;
  averageRating: number | null;
};

export type UploadEvidenceResponse = {
  evidenceId: string;
  uploadStatus: 'COMPLETE';
};

export type SubmitReviewPayload = {
  rating: number;
  content: string;
  evidenceIds?: string[];
};

export type SubmitReviewResponse = {
  reviewId: string;
  submissionStatus: 'SUBMITTED';
  publicationState?: string;
};

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_IMAGE_EXT = /\.(?:jpe?g|png|webp)$/i;

export function isPictureFile(file: File): boolean {
  if (file.type) {
    return ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase());
  }
  return ALLOWED_IMAGE_EXT.test(file.name);
}

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `rev-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export async function fetchPlaceReviews(recordId: string): Promise<PublicReviewPage> {
  const data = await api<Partial<PublicReviewPage>>(
    `/discovery/${encodeURIComponent(recordId)}/reviews`,
  );
  const reviews: PublicReviewItem[] = Array.isArray(data?.reviews)
    ? data.reviews
        .filter(
          (item): item is PublicReviewItem =>
            Boolean(item) &&
            typeof item.id === 'string' &&
            typeof item.rating === 'number' &&
            typeof item.content === 'string',
        )
        .map((item) => ({
          id: item.id,
          rating: item.rating,
          content: item.content,
          submittedAt: typeof item.submittedAt === 'string' ? item.submittedAt : '',
          photos: Array.isArray(item.photos)
            ? item.photos.filter(
                (photo): photo is PublicReviewPhoto =>
                  Boolean(photo) &&
                  typeof photo.id === 'string' &&
                  typeof photo.url === 'string',
              )
            : [],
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
): Promise<UploadEvidenceResponse> {
  const formData = new FormData();
  formData.append('kind', 'PHOTO');
  formData.append('file', file);

  let response: Response;
  try {
    response = await fetch(`/api/discovery/${encodeURIComponent(recordId)}/review-evidence`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'X-Vivu-Request': '1',
      },
      body: formData,
    });
  } catch {
    throw new ApiFailure(
      0,
      'NETWORK_ERROR',
      'We could not upload the picture. You can still submit your review without attaching it.',
    );
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiFailure(
      response.status,
      body.code || 'UPLOAD_FAILED',
      body.message || 'This picture could not be uploaded. You can still submit your review without it.',
      body.fieldErrors || {},
    );
  }

  return response.json();
}

export async function submitPlaceReview(
  recordId: string,
  payload: SubmitReviewPayload,
  idempotencyKey: string,
): Promise<SubmitReviewResponse> {
  return api<SubmitReviewResponse>(`/discovery/${encodeURIComponent(recordId)}/reviews`, {
    method: 'POST',
    headers: {
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify(payload),
  });
}
