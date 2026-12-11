import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PlaceDetail } from '../src/trips/Discovery';
import { designPlaces } from '../src/trips/destinations';
import { FeatureProvider } from '../src/trips/FeatureNotice';

const dragonBridge = designPlaces[0];

function renderPlaceDetail(props?: Partial<Parameters<typeof PlaceDetail>[0]>) {
  return render(
    <FeatureProvider>
      <PlaceDetail
        place={dragonBridge}
        onExplore={vi.fn()}
        onAdd={vi.fn()}
        onDetails={vi.fn()}
        {...props}
      />
    </FeatureProvider>,
  );
}

describe('US017 & US018 Place reviews, ratings, picture-only upload, and public photo gallery UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('displays empty state when no eligible public reviews exist (US018)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ reviews: [], count: 0, averageRating: null }), {
          status: 200,
        }),
      ),
    );

    renderPlaceDetail();

    expect(await screen.findByText(/No reviews yet for Dragon Bridge/i)).toBeInTheDocument();
    expect(screen.getByText(/0 reviews/i)).toBeInTheDocument();
  });

  it('displays eligible public reviews, public photos for everyone, and opens full-size photo lightbox', async () => {
    const photoUrl = '/api/discovery/dragon-bridge/reviews/rev-2/photos/photo-1';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            reviews: [
              {
                id: 'rev-1',
                rating: 4,
                content: 'Lovely breeze along the Han River.',
                submittedAt: '2026-11-14T10:00:00.000Z',
                photos: [],
              },
              {
                id: 'rev-2',
                rating: 5,
                content: 'Arrive by 20:30 on the east riverbank for the fire show!',
                submittedAt: '2026-11-15T12:00:00.000Z',
                photos: [{ id: 'photo-1', url: photoUrl }],
              },
            ],
            count: 2,
            averageRating: 4.5,
          }),
          { status: 200 },
        ),
      ),
    );

    renderPlaceDetail();

    expect(await screen.findByText(/4\.5 · 2 reviews/)).toBeInTheDocument();
    expect(screen.getByText('Lovely breeze along the Han River.')).toBeInTheDocument();
    expect(
      screen.getByText('Arrive by 20:30 on the east riverbank for the fire show!'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/verified purchase/i)).not.toBeInTheDocument();

    const thumbButton = screen.getByRole('button', { name: 'View review photo 1' });
    expect(thumbButton.querySelector('img')).toHaveAttribute('src', photoUrl);

    fireEvent.click(thumbButton);
    const lightbox = screen.getByRole('dialog', { name: 'Full-size review photo' });
    expect(lightbox.querySelector('img')).toHaveAttribute('src', photoUrl);

    fireEvent.click(screen.getByRole('button', { name: 'Close photo preview' }));
    expect(screen.queryByRole('dialog', { name: 'Full-size review photo' })).not.toBeInTheDocument();
  });

  it('submits a valid review without any photo and refreshes ratings (US017-AC01, US017-AC02)', async () => {
    let submitted = false;
    const fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/api/discovery/dragon-bridge/reviews') && init?.method === 'POST') {
        submitted = true;
        const headers = init.headers as Record<string, string>;
        expect(headers['Idempotency-Key']).toBeTruthy();
        const body = JSON.parse(String(init.body));
        expect(body).toEqual({
          rating: 4,
          content: 'Visited Saturday evening right before 21:00.',
        });
        expect(body.evidenceIds).toBeUndefined();
        return new Response(
          JSON.stringify({
            reviewId: 'new-rev-1',
            submissionStatus: 'SUBMITTED',
            publicationState: 'PUBLISHED',
          }),
          { status: 201 },
        );
      }
      return new Response(
        JSON.stringify(
          submitted
            ? {
                reviews: [
                  {
                    id: 'new-rev-1',
                    rating: 4,
                    content: 'Visited Saturday evening right before 21:00.',
                    submittedAt: '2026-11-21T14:00:00.000Z',
                    photos: [],
                  },
                ],
                count: 1,
                averageRating: 4,
              }
            : { reviews: [], count: 0, averageRating: null },
        ),
        { status: 200 },
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    renderPlaceDetail();
    await screen.findByText(/No reviews yet for Dragon Bridge/i);

    fireEvent.click(screen.getByRole('button', { name: '+ Write a Review' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Rate 4 out of 5' }));
    fireEvent.click(screen.getByRole('button', { name: 'Great night view' }));
    fireEvent.change(screen.getByLabelText('Your review'), {
      target: { value: 'Visited Saturday evening right before 21:00.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit Review' }));

    expect(await screen.findByRole('status')).toHaveTextContent(/Review submitted \(SUBMITTED\)/i);
    expect(await screen.findByText(/4\.0 · 1 review/)).toBeInTheDocument();
    expect(screen.getByText('Visited Saturday evening right before 21:00.')).toBeInTheDocument();
  });

  it('rejects non-picture files (such as PDF or TXT) and still allows valid text submission (US017-AC04)', async () => {
    const fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/reviews') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        expect(body).toEqual({
          rating: 5,
          content: 'Still submitting valid text without non-image file.',
        });
        return new Response(
          JSON.stringify({
            reviewId: 'rev-after-non-image',
            submissionStatus: 'SUBMITTED',
            publicationState: 'PUBLISHED',
          }),
          { status: 201 },
        );
      }
      return new Response(JSON.stringify({ reviews: [], count: 0, averageRating: null }), {
        status: 200,
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderPlaceDetail();
    await screen.findByText(/No reviews yet for Dragon Bridge/i);

    fireEvent.click(screen.getByRole('button', { name: '+ Write a Review' }));
    const fileInput = screen.getByLabelText('Upload optional review photo');
    const pdfFile = new File(['%PDF-1.4\n%%EOF'], 'receipt.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [pdfFile] } });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Only picture files \(JPG, PNG, or WebP\) are allowed/i,
    );

    fireEvent.change(screen.getByLabelText('Your review'), {
      target: { value: 'Still submitting valid text without non-image file.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit Review' }));

    expect(await screen.findByRole('status')).toHaveTextContent(/Review submitted/i);
  });

  it('uploads an optional picture, displays it publicly after submission, and omits any verified badge', async () => {
    const evidenceId = '44444444-4444-4444-8444-444444444444';
    const reviewId = '55555555-5555-4555-8555-555555555555';
    const photoUrl = `/api/discovery/dragon-bridge/reviews/${reviewId}/photos/${evidenceId}`;
    let submitted = false;

    const fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/review-evidence')) {
        return new Response(JSON.stringify({ evidenceId, uploadStatus: 'COMPLETE' }), {
          status: 201,
        });
      }
      if (url.endsWith('/reviews') && init?.method === 'POST') {
        submitted = true;
        const body = JSON.parse(String(init.body));
        expect(body.evidenceIds).toEqual([evidenceId]);
        return new Response(
          JSON.stringify({
            reviewId,
            submissionStatus: 'SUBMITTED',
            publicationState: 'PUBLISHED',
          }),
          { status: 201 },
        );
      }
      return new Response(
        JSON.stringify(
          submitted
            ? {
                reviews: [
                  {
                    id: reviewId,
                    rating: 5,
                    content: 'Great dragon fire show photo!',
                    submittedAt: '2026-11-21T15:00:00.000Z',
                    photos: [{ id: evidenceId, url: photoUrl }],
                  },
                ],
                count: 1,
                averageRating: 5,
              }
            : { reviews: [], count: 0, averageRating: null },
        ),
        { status: 200 },
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    renderPlaceDetail();
    await screen.findByText(/No reviews yet for Dragon Bridge/i);

    fireEvent.click(screen.getByRole('button', { name: '+ Write a Review' }));
    const fileInput = screen.getByLabelText('Upload optional review photo');
    const photo = new File(['png-bytes'], 'fire-show.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [photo] } });

    expect(await screen.findByText(/fire-show\.png/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Your review'), {
      target: { value: 'Great dragon fire show photo!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit Review' }));

    const notice = await screen.findByRole('status');
    expect(notice).toHaveTextContent(/Review submitted \(SUBMITTED\)/i);
    expect(notice).toHaveTextContent(/does not grant a verified badge/i);
    expect(await screen.findByRole('button', { name: 'View review photo 1' })).toBeInTheDocument();
  });

  it('rejects blank review content and allows skipping/cancelling without creating a review (US017-AC09, US017-AC10)', async () => {
    const onAdd = vi.fn();
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ reviews: [], count: 0, averageRating: null }), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderPlaceDetail({ onAdd });
    await screen.findByText(/No reviews yet for Dragon Bridge/i);

    fireEvent.click(screen.getByRole('button', { name: '+ Write a Review' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit Review' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Please write a short review/i);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: '+ Add to Day 1 Itinerary' }));
    expect(onAdd).toHaveBeenCalledWith(dragonBridge);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
