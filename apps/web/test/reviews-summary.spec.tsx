import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DiscoveryReviewsSection } from '../src/sprint3/reviews/DiscoveryReviewsSection';
import { fixturePublicReviews, fixtureReviewSummary } from '../src/sprint3/fixtures';
import { I18nProvider } from '../src/i18n/I18nContext';

describe('DiscoveryReviewsSection (US017, US018, US021)', () => {
  it('submits a valid review without any attachment and updates public ratings without exposing private evidence', async () => {
    render(
      <I18nProvider initialLanguage="vi">
        <DiscoveryReviewsSection
          recordId="rec-1"
          recordName="Quán Cơm Nhà Hội An"
          initialReviewPage={fixturePublicReviews}
          initialSummary={fixtureReviewSummary}
        />
      </I18nProvider>,
    );

    expect(screen.getByText(/2 đánh giá công khai/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+ Viết đánh giá (tùy chọn)' }));

    fireEvent.change(screen.getByLabelText('Mức đánh giá (1–5 sao)'), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText('Nội dung trải nghiệm'), {
      target: { value: 'Món cơm gà rất ngon, nhân viên nhiệt tình và không gian sạch sẽ.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi đánh giá' }));

    expect(await screen.findByText(/Đã ghi nhận đánh giá của bạn/)).toBeInTheDocument();
    expect(screen.getByText(/3 đánh giá công khai/)).toBeInTheDocument();
    expect(
      screen.getByText('Món cơm gà rất ngon, nhân viên nhiệt tình và không gian sạch sẽ.'),
    ).toBeInTheDocument();
    // Never renders verified-use badge
    expect(screen.queryByText(/verified/i)).not.toBeInTheDocument();
  });

  it('allows valid review submission even after a failed optional evidence upload', async () => {
    render(
      <I18nProvider initialLanguage="vi">
        <DiscoveryReviewsSection
          recordId="rec-2"
          recordName="Quán Cơm Nhà Hội An"
          initialReviewPage={fixturePublicReviews}
          initialSummary={fixtureReviewSummary}
          simulateUploadError
        />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: '+ Viết đánh giá (tùy chọn)' }));
    const fileInput = screen.getByLabelText(/Tệp minh chứng riêng tư/);
    const fakeReceipt = new File(['receipt-bytes'], 'hoa-don-rieng-tu.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [fakeReceipt] } });

    expect(await screen.findByRole('alert')).toHaveTextContent(/Tải tệp minh chứng thất bại/);

    // User can still submit valid text & rating without the failed attachment
    fireEvent.change(screen.getByLabelText('Nội dung trải nghiệm'), {
      target: { value: 'Không cần đính kèm hóa đơn nhưng vẫn gửi đánh giá thành công.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi đánh giá' }));

    expect(await screen.findByText(/Đã ghi nhận đánh giá của bạn/)).toBeInTheDocument();
    expect(
      screen.getByText('Không cần đính kèm hóa đơn nhưng vẫn gửi đánh giá thành công.'),
    ).toBeInTheDocument();
    // Private filename must never appear in public list
    expect(screen.queryByText(/hoa-don-rieng-tu\.png/)).not.toBeInTheDocument();
  });

  it('links summary claims directly to supporting public reviews', () => {
    render(
      <I18nProvider initialLanguage="vi">
        <DiscoveryReviewsSection
          recordId="rec-3"
          recordName="Quán Phở"
          initialReviewPage={fixturePublicReviews}
          initialSummary={fixtureReviewSummary}
        />
      </I18nProvider>,
    );

    const evidenceButtons = screen.getAllByRole('button', { name: /Xem dẫn chứng #rev-1/ });
    fireEvent.click(evidenceButtons[0]);

    const targetReview = document.getElementById('public-review-rec-3-rev-1');
    expect(targetReview).toHaveClass('is-highlighted');
  });

  it('handles NO_REVIEWS and UNAVAILABLE summary states gracefully in both Vietnamese and English', () => {
    const { rerender } = render(
      <I18nProvider initialLanguage="vi">
        <DiscoveryReviewsSection
          recordId="rec-empty"
          recordName="Địa điểm mới"
          initialReviewPage={{ reviews: [], count: 0, averageRating: null }}
          initialSummary={{
            ...fixtureReviewSummary,
            recordId: 'rec-empty',
            status: 'NO_REVIEWS',
            overview: [],
            pros: [],
            cons: [],
            notableDetails: [],
            analyzedDistinctReviews: 0,
          }}
        />
      </I18nProvider>,
    );
    expect(screen.getByText(/Chưa có đánh giá công khai \(0 đánh giá\)/)).toBeInTheDocument();
    expect(
      screen.getByText(/Chưa có đủ đánh giá công khai để tạo bản tóm tắt/),
    ).toBeInTheDocument();

    rerender(
      <I18nProvider initialLanguage="vi">
        <DiscoveryReviewsSection
          key="unavailable"
          recordId="rec-unavail"
          recordName="Địa điểm lỗi tóm tắt"
          initialReviewPage={fixturePublicReviews}
          initialSummary={{
            ...fixtureReviewSummary,
            recordId: 'rec-unavail',
            status: 'UNAVAILABLE',
            overview: [],
            pros: [],
            cons: [],
            notableDetails: [],
          }}
        />
      </I18nProvider>,
    );
    expect(screen.getByText(/Bản tóm tắt tạm thời chưa khả dụng/)).toBeInTheDocument();
    expect(screen.getByText(/2 đánh giá công khai/)).toBeInTheDocument();

    rerender(
      <I18nProvider key="en" initialLanguage="en">
        <DiscoveryReviewsSection
          key="unavailable-en"
          recordId="rec-unavail-en"
          recordName="Hoi An Kitchen"
          initialReviewPage={fixturePublicReviews}
          initialSummary={{
            ...fixtureReviewSummary,
            recordId: 'rec-unavail-en',
            status: 'UNAVAILABLE',
            overview: [],
            pros: [],
            cons: [],
            notableDetails: [],
          }}
        />
      </I18nProvider>,
    );
    expect(screen.getByText(/Review summary is temporarily unavailable/)).toBeInTheDocument();
    expect(screen.getByText(/2 public reviews/)).toBeInTheDocument();
  });
});
