import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../src/i18n/I18nContext';
import { CatalogReviews } from '../src/reviews/CatalogReviews';
import { fixturePublicReviews } from '../src/sprint3/fixtures';
import { DiscoveryReviewsSection } from '../src/sprint3/reviews/DiscoveryReviewsSection';

function renderLiveReviews(
  props?: Partial<Parameters<typeof DiscoveryReviewsSection>[0]> & { onAdd?: () => void },
) {
  const { onAdd, ...sectionProps } = props ?? {};
  return render(
    <I18nProvider initialLanguage="en">
      <DiscoveryReviewsSection
        recordId="dragon-bridge"
        recordName="Dragon Bridge"
        useLiveApi
        {...sectionProps}
      />
      {onAdd && (
        <button type="button" onClick={onAdd}>
          + Add to Day 1 Itinerary
        </button>
      )}
    </I18nProvider>,
  );
}

describe('DiscoveryReviewsSection fixture & preview compatibility (PR #65)', () => {
  it('submits a valid review without attachment in fixture mode and updates public ratings without exposing private evidence', async () => {
    render(
      <I18nProvider initialLanguage="vi">
        <DiscoveryReviewsSection
          recordId="rec-1"
          recordName="Quán Cơm Nhà Hội An"
          initialReviewPage={fixturePublicReviews}
        />
      </I18nProvider>,
    );

    expect(screen.getByText(/2 đánh giá công khai/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+ Viết đánh giá (tùy chọn)' }));

    fireEvent.click(screen.getByRole('radio', { name: '5 sao' }));
    fireEvent.change(screen.getByLabelText('Nội dung trải nghiệm'), {
      target: { value: 'Món cơm gà rất ngon, nhân viên nhiệt tình và không gian sạch sẽ.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi đánh giá' }));

    expect(await screen.findByText(/Đã ghi nhận đánh giá của bạn/)).toBeInTheDocument();
    expect(screen.getByText(/3 đánh giá công khai/)).toBeInTheDocument();
    expect(
      screen.getByText('Món cơm gà rất ngon, nhân viên nhiệt tình và không gian sạch sẽ.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/verified/i)).not.toBeInTheDocument();
  });

  it('allows valid review submission even after a failed optional evidence upload in fixture mode', async () => {
    render(
      <I18nProvider initialLanguage="vi">
        <DiscoveryReviewsSection
          recordId="rec-2"
          recordName="Quán Cơm Nhà Hội An"
          initialReviewPage={fixturePublicReviews}
          simulateUploadError
        />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: '+ Viết đánh giá (tùy chọn)' }));
    const fileInput = screen.getByLabelText(/Tệp đính kèm tùy chọn/);
    const fakeReceipt = new File(['receipt-bytes'], 'hoa-don-rieng-tu.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [fakeReceipt] } });

    expect(await screen.findByRole('alert')).toHaveTextContent(/Tải tệp minh chứng thất bại/);

    fireEvent.change(screen.getByLabelText('Nội dung trải nghiệm'), {
      target: { value: 'Không cần đính kèm hóa đơn nhưng vẫn gửi đánh giá thành công.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi đánh giá' }));

    expect(await screen.findByText(/Đã ghi nhận đánh giá của bạn/)).toBeInTheDocument();
    expect(screen.queryByText(/hoa-don-rieng-tu\.png/)).not.toBeInTheDocument();
  });
});

describe('Live DiscoveryReviewsSection & CatalogReviews wiring (US017-US018)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('loads live review list and updates rating aggregate', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        const url = String(input);
        if (url.endsWith('/api/discovery/dragon-bridge/reviews')) {
          return new Response(
            JSON.stringify({
              reviews: [
                {
                  id: 'rev-1',
                  rating: 4,
                  content: 'Evening breeze along the Han River.',
                  submittedAt: '2026-11-14T10:00:00.000Z',
                },
                {
                  id: 'rev-2',
                  rating: 5,
                  content: 'Great fire show at 21:00!',
                  submittedAt: '2026-11-15T12:00:00.000Z',
                },
              ],
              count: 2,
              averageRating: 4.5,
            }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({ message: 'Not configured' }), { status: 404 });
      }),
    );

    renderLiveReviews();

    expect(await screen.findByText('★ 4.5')).toBeInTheDocument();
    expect(screen.getByText(/2 public reviews/)).toBeInTheDocument();
    expect(screen.getByText('Evening breeze along the Han River.')).toBeInTheDocument();
    expect(screen.getByText('Great fire show at 21:00!')).toBeInTheDocument();
  });

  it('uploads private RECEIPT PDF, preserves Idempotency-Key across retries, displays API publicationState, and keeps evidence private', async () => {
    const evidenceId = '44444444-4444-4444-8444-444444444444';
    const capturedKeys: string[] = [];
    let attemptCount = 0;

    const fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/api/discovery/dragon-bridge/review-evidence') && init?.method === 'POST') {
        const form = init.body as FormData;
        expect(form.get('kind')).toBe('RECEIPT');
        return new Response(JSON.stringify({ evidenceId, uploadStatus: 'COMPLETE' }), {
          status: 201,
        });
      }
      if (url.endsWith('/api/discovery/dragon-bridge/reviews') && init?.method === 'POST') {
        attemptCount++;
        const headers = init.headers as Record<string, string>;
        capturedKeys.push(headers['Idempotency-Key']);
        const body = JSON.parse(String(init.body));
        expect(body).toEqual({
          rating: 5,
          content: 'Submitted with private PDF receipt.',
          evidenceIds: [evidenceId],
        });
        if (attemptCount === 1) {
          return new Response(
            JSON.stringify({ code: 'SERVICE_UNAVAILABLE', message: 'Temporary failure' }),
            { status: 503 },
          );
        }
        return new Response(
          JSON.stringify({
            reviewId: 'rev-pending-1',
            submissionStatus: 'SUBMITTED',
            publicationState: 'SUBMITTED',
          }),
          { status: 201 },
        );
      }
      if (url.endsWith('/api/discovery/dragon-bridge/reviews')) {
        // Server keeps SUBMITTED review out of public list until published
        return new Response(JSON.stringify({ reviews: [], count: 0, averageRating: null }), {
          status: 200,
        });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderLiveReviews();
    await screen.findByText(/No public reviews yet \(0 reviews\)/);

    fireEvent.click(screen.getByRole('button', { name: '+ Write a review (optional)' }));

    const fileInput = screen.getByLabelText(/Optional attachment file/);
    const receiptPdf = new File(['%PDF-1.4\n%%EOF'], 'private-invoice.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(fileInput, { target: { files: [receiptPdf] } });
    expect(await screen.findByText(/private-invoice\.pdf/)).toBeInTheDocument();
    // Receipts/PDFs must never display the public consent toggle
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.getByText(/Receipts and PDF files are always kept private/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Your experience'), {
      target: { value: 'Submitted with private PDF receipt.' },
    });

    // First submit fails (503)
    fireEvent.click(screen.getByRole('button', { name: 'Submit review' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Temporary failure/);

    // Second submit retries the exact same payload -> MUST reuse the exact same Idempotency-Key!
    fireEvent.click(screen.getByRole('button', { name: 'Submit review' }));

    const statusBanner = await screen.findByText(/Your review has been recorded for this place/);
    expect(statusBanner).toHaveTextContent(/Submission: SUBMITTED/);
    expect(statusBanner).toHaveTextContent(/Publication state: SUBMITTED/);

    expect(capturedKeys).toHaveLength(2);
    expect(capturedKeys[0]).toBeTruthy();
    expect(capturedKeys[1]).toBe(capturedKeys[0]);

    // Non-public SUBMITTED review and private receipt filename never appear in public list
    expect(screen.queryByText('Submitted with private PDF receipt.')).not.toBeInTheDocument();
    expect(screen.queryByText(/private-invoice\.pdf/)).not.toBeInTheDocument();
  });

  it('generates a fresh Idempotency-Key when the payload changes and leaves itinerary features usable when skipping review', async () => {
    const onAdd = vi.fn();
    const capturedKeys: string[] = [];
    let attempt = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/api/discovery/dragon-bridge/reviews') && init?.method === 'POST') {
          attempt++;
          capturedKeys.push((init.headers as Record<string, string>)['Idempotency-Key']);
          if (attempt === 1) {
            return new Response(JSON.stringify({ message: 'Try again' }), { status: 503 });
          }
          return new Response(
            JSON.stringify({
              reviewId: 'rev-pub-1',
              submissionStatus: 'SUBMITTED',
              publicationState: 'PUBLISHED',
            }),
            { status: 201 },
          );
        }
        if (url.endsWith('/api/discovery/dragon-bridge/reviews')) {
          return new Response(
            JSON.stringify(
              attempt >= 2
                ? {
                    reviews: [
                      {
                        id: 'rev-pub-1',
                        rating: 4,
                        content: 'Updated text after edit.',
                        submittedAt: '2026-11-20T10:00:00.000Z',
                      },
                    ],
                    count: 1,
                    averageRating: 4,
                  }
                : { reviews: [], count: 0, averageRating: null },
            ),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({}), { status: 404 });
      }),
    );

    renderLiveReviews({ onAdd });
    await screen.findByText(/No public reviews yet \(0 reviews\)/);

    fireEvent.click(screen.getByRole('button', { name: '+ Write a review (optional)' }));
    fireEvent.change(screen.getByLabelText('Your experience'), {
      target: { value: 'Initial text' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit review' }));
    await screen.findByRole('alert');

    // Edit payload before submitting again -> new Idempotency-Key
    fireEvent.click(screen.getByRole('radio', { name: '4 stars' }));
    fireEvent.change(screen.getByLabelText('Your experience'), {
      target: { value: 'Updated text after edit.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit review' }));

    expect(
      await screen.findByText(/Your review has been recorded for this place/),
    ).toHaveTextContent(/Publication state: PUBLISHED/);
    expect(capturedKeys).toHaveLength(2);
    expect(capturedKeys[0]).not.toBe(capturedKeys[1]);
    expect(await screen.findByText('★ 4.0')).toBeInTheDocument();
    expect(screen.getByText(/1 public review/)).toBeInTheDocument();

    // Itinerary action remains usable
    fireEvent.click(screen.getByRole('button', { name: '+ Add to Day 1 Itinerary' }));
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it('sends publicEvidenceIds when user toggles public consent and renders public attachments', async () => {
    const evidenceId = '55555555-5555-4555-8555-555555555555';
    let submitted = false;
    let submittedBody: unknown = null;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, init?: RequestInit) => {
        const url = String(input);
        if (
          url.endsWith('/api/discovery/dragon-bridge/review-evidence') &&
          init?.method === 'POST'
        ) {
          return new Response(JSON.stringify({ evidenceId, uploadStatus: 'COMPLETE' }), {
            status: 201,
          });
        }
        if (url.endsWith('/api/discovery/dragon-bridge/reviews') && init?.method === 'POST') {
          submittedBody = JSON.parse(String(init.body));
          submitted = true;
          return new Response(
            JSON.stringify({
              reviewId: 'rev-public-photo-1',
              submissionStatus: 'SUBMITTED',
              publicationState: 'PUBLISHED',
            }),
            { status: 201 },
          );
        }
        if (url.endsWith('/api/discovery/dragon-bridge/reviews')) {
          return new Response(
            JSON.stringify(
              submitted
                ? {
                    reviews: [
                      {
                        id: 'rev-public-photo-1',
                        rating: 4,
                        content: 'Nice river view with public photo.',
                        submittedAt: '2026-11-20T10:00:00.000Z',
                        attachments: [
                          {
                            id: evidenceId,
                            kind: 'PHOTO',
                            contentType: 'image/png',
                            url: `/api/discovery/dragon-bridge/reviews/rev-public-photo-1/attachments/${evidenceId}`,
                          },
                        ],
                      },
                    ],
                    count: 1,
                    averageRating: 4,
                  }
                : { reviews: [], count: 0, averageRating: null },
            ),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({}), { status: 404 });
      }),
    );

    renderLiveReviews();
    await screen.findByText(/No public reviews yet \(0 reviews\)/);

    fireEvent.click(screen.getByRole('button', { name: '+ Write a review (optional)' }));
    fireEvent.click(screen.getByRole('radio', { name: '4 stars' }));

    const fileInput = screen.getByLabelText(/Optional attachment file/);
    const photo = new File(['png-bytes'], 'river-view.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [photo] } });
    expect(await screen.findByText(/river-view\.png/)).toBeInTheDocument();

    const consentBtn = screen.getByRole('switch', {
      name: /Agree to make this photo public with my review/,
    });
    expect(consentBtn).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(consentBtn);
    expect(consentBtn).toHaveAttribute('aria-checked', 'true');

    fireEvent.change(screen.getByLabelText('Your experience'), {
      target: { value: 'Nice river view with public photo.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit review' }));

    expect(
      await screen.findByText(/Your review has been recorded for this place/),
    ).toBeInTheDocument();
    expect(await screen.findByText('Nice river view with public photo.')).toBeInTheDocument();
    expect(submittedBody).toEqual({
      rating: 4,
      content: 'Nice river view with public photo.',
      evidenceIds: [evidenceId],
      publicEvidenceIds: [evidenceId],
    });
    const img = screen.getByAltText('Review attachment');
    expect(img).toHaveAttribute(
      'src',
      `/api/discovery/dragon-bridge/reviews/rev-public-photo-1/attachments/${evidenceId}`,
    );
  });

  it('shows an error alert when loading public reviews fails and does not fetch /review-summary by default', async () => {
    const requestedUrls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        const url = String(input);
        requestedUrls.push(url);
        return new Response(JSON.stringify({ message: 'Internal error' }), { status: 500 });
      }),
    );

    renderLiveReviews();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Could not load public reviews right now/,
    );
    expect(screen.queryByText(/No public reviews yet\. Be the first/)).not.toBeInTheDocument();
    expect(requestedUrls.some((url) => url.includes('/review-summary'))).toBe(false);
  });

  it.each([401, 503])(
    'keeps the text form usable after a live upload fails with %s',
    async (status) => {
      const empty = { reviews: [], count: 0, averageRating: null };
      const mock = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(Response.json(empty))
        .mockResolvedValueOnce(Response.json({ message: 'Upload failed' }, { status }))
        .mockResolvedValueOnce(
          status === 401
            ? Response.json({}, { status })
            : Response.json({
                reviewId: 'r',
                submissionStatus: 'SUBMITTED',
                publicationState: 'PUBLISHED',
              }),
        )
        .mockResolvedValueOnce(
          Response.json({
            reviews: [{ id: 'r', rating: 5, content: 'Good trip' }],
            count: 1,
            averageRating: 5,
          }),
        );
      vi.stubGlobal('fetch', mock);
      renderLiveReviews();
      await screen.findByText(/No public reviews yet \(0 reviews\)/);
      fireEvent.click(screen.getByRole('button', { name: '+ Write a review (optional)' }));
      fireEvent.change(screen.getByLabelText('Your experience'), {
        target: { value: 'Good trip' },
      });
      fireEvent.change(screen.getByLabelText(/Optional attachment file/), {
        target: { files: [new File(['image'], 'image.png', { type: 'image/png' })] },
      });
      expect(await screen.findByRole('alert')).toHaveTextContent(
        status === 401 ? 'Sign in to upload a file.' : 'Upload failed',
      );
      fireEvent.click(screen.getByRole('button', { name: 'Submit review' }));
      if (status === 401)
        expect(await screen.findByText('Sign in to submit a review.')).toHaveAttribute(
          'role',
          'alert',
        );
      else expect(await screen.findByText(/Your review has been recorded/)).toBeInTheDocument();
      expect(JSON.parse(String(mock.mock.calls[2][1]?.body))).toEqual({
        rating: 5,
        content: 'Good trip',
      });
    },
  );

  it('mounts optional review loading and submission inside Explore CatalogReviews with automatic loading', async () => {
    const placeUuid = 'c33a0000-0000-4000-8000-000000000099';
    const fetchMock = vi.fn(async () =>
      Response.json({
        reviews: [
          { id: 'r1', rating: 5, content: 'Great coffee!', submittedAt: '2026-12-01T00:00:00Z' },
        ],
        count: 1,
        averageRating: 5,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    render(
      <I18nProvider initialLanguage="en">
        <CatalogReviews recordId={placeUuid} recordName="Café Hà Nội" />
      </I18nProvider>,
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Great coffee!')).toBeInTheDocument();
    expect(screen.getByText('★ 5.0')).toBeInTheDocument();
  });
});
