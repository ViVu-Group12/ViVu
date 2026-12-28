import type { PublicReviewPage } from './types';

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
