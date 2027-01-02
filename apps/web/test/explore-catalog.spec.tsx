import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { ExploreDiscoveryPanel } from '../src/explore/ExploreDiscoveryPanel';
import { DemoDiscoveryReviews } from '../src/explore/DemoDiscoveryReviews';
import { I18nProvider } from '../src/i18n/I18nContext';
import { FeatureProvider } from '../src/trips/FeatureNotice';
import { PlannerHeader } from '../src/trips/PlannerHeader';
import { Profile } from '../src/trips/Profile';

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.removeItem('vivu.language');
});

const placeId = 'c33a0000-0000-4000-8000-000000000099';
const place = {
  id: placeId,
  photoUrls: ['data:image/jpeg;base64,test', '/catalog/../private.jpg', '/catalog/cafe-ha-noi.jpg'],
  name: 'Café Hà Nội',
  region: 'Hà Nội',
  kind: 'RESTAURANT',
  address: 'Hà Nội',
  lat: 21.03,
  lng: 105.85,
  indicativePrice: null,
  rating: null,
  updatedAt: null,
  websiteUrl: 'https://example.com/',
  phone: '+842412345678',
  evidence: [],
};
const onPlaces = () => undefined;

function Panel() {
  const [selectedId, onSelect] = useState<string | null>(null);
  return (
    <ExploreDiscoveryPanel
      header={null}
      selectedId={selectedId}
      onSelect={onSelect}
      onPlaces={onPlaces}
      onClose={() => undefined}
    />
  );
}

it('requests structured filters and fetches detail, then restores the result and keyboard focus', async () => {
  const fetcher = vi.fn(async (input: string) => {
    if (input.endsWith('/regions')) return Response.json({ items: ['Hà Nội'] });
    if (input.endsWith(`/${placeId}`)) return Response.json(place);
    return Response.json({ items: [place], total: 1 });
  });
  vi.stubGlobal('fetch', fetcher);
  render(<Panel />);
  fireEvent.click(screen.getByRole('button', { name: 'Restaurant' }));
  fireEvent.click(screen.getByRole('button', { name: 'Hotel' }));
  await waitFor(() =>
    expect(
      fetcher.mock.calls.some(
        ([url]) => new URL(url, 'http://localhost').searchParams.get('kind') === 'RESTAURANT,HOTEL',
      ),
    ).toBe(true),
  );
  const button = await screen.findByRole('button', { name: 'Details for Café Hà Nội' });
  expect(button.closest('li')?.querySelector('img')).toHaveAttribute(
    'src',
    '/catalog/cafe-ha-noi.jpg',
  );
  fireEvent.click(button);
  const heading = await screen.findByRole('heading', { name: 'Café Hà Nội' });
  expect(heading).toHaveFocus();
  const hero = document.querySelector('img.explore-detail-photo')!;
  expect(hero).toHaveAttribute('src', '/catalog/cafe-ha-noi.jpg');
  fireEvent.error(hero);
  expect(document.querySelector('.explore-detail-photo.explore-card-thumb--empty')).toBeTruthy();
  const websiteLink = screen.getByRole('link', { name: 'Open website' });
  expect(websiteLink).toHaveAttribute('href', 'https://example.com/');
  expect(websiteLink).toHaveAttribute('target', '_blank');
  expect(websiteLink).toHaveAttribute('rel', 'noopener noreferrer');
  expect(screen.getByRole('link', { name: 'Call +842412345678' })).toHaveAttribute(
    'href',
    'tel:+842412345678',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Back to results' }));
  expect(button).toHaveFocus();
  expect(screen.getByRole('button', { name: 'Restaurant' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

it('keeps allergy exclusions explicit when the catalog has no verified matches', async () => {
  const fetcher = vi.fn(async (input: string) =>
    input.includes('/records?')
      ? Response.json({ items: [], total: 0 })
      : Response.json({ items: [] }),
  );
  vi.stubGlobal('fetch', fetcher);
  render(<Panel />);
  fireEvent.click(screen.getByRole('button', { name: 'Peanut allergy' }));
  expect(await screen.findByText(/No results with verified ingredient/)).toBeVisible();
  expect(
    fetcher.mock.calls.some(
      ([url]) =>
        new URL(url, 'http://localhost').searchParams.get('excludedAllergens') === 'peanut',
    ),
  ).toBe(true);
});

it('shows sample review scores and evidence without review or rating inputs', () => {
  const { container } = render(
    <DemoDiscoveryReviews recordId="demo" recordName="Demo place" language="en" />,
  );

  expect(screen.getByRole('heading', { name: 'Public Reviews & Summary' })).toBeVisible();
  expect(screen.getByRole('heading', { name: /Public reviews \(\d+\)/ })).toBeVisible();
  expect(screen.getAllByRole('button', { name: /View evidence/ }).length).toBeGreaterThan(0);
  expect(screen.queryByRole('button', { name: /Write a review|Submit review/i })).toBeNull();
  expect(container.querySelector('form, textarea, select, input')).toBeNull();
});

it.each([
  {
    websiteUrl: place.websiteUrl,
    phone: null,
    missing: 'No verified phone number.',
    link: 'Open website',
  },
  {
    websiteUrl: null,
    phone: place.phone,
    missing: 'No verified website.',
    link: 'Call +842412345678',
  },
])(
  'keeps each valid contact usable when the other channel is missing',
  async ({ websiteUrl, phone, missing, link }) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => {
        if (input.endsWith('/regions')) return Response.json({ items: [place.region] });
        if (input.endsWith(`/${placeId}`)) return Response.json({ ...place, websiteUrl, phone });
        return Response.json({ items: [place], total: 1 });
      }),
    );
    render(<Panel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Details for Café Hà Nội' }));
    expect(await screen.findByText(missing)).toBeVisible();
    expect(screen.getByRole('link', { name: link })).toBeVisible();
  },
);

it('syncs ExploreDiscoveryPanel filters, place details, and reviews with shared I18nContext across PlannerHeader and Profile', async () => {
  const fetcher = vi.fn(async (input: string) => {
    if (input.endsWith('/regions')) return Response.json({ items: ['Hà Nội'] });
    if (input.endsWith(`/${placeId}`)) return Response.json(place);
    if (input.includes('/reviews/summary')) {
      return Response.json({
        recordId: placeId,
        status: 'NO_REVIEWS',
        summary: null,
        reviewCount: 0,
        generatedAt: null,
        evidence: [],
      });
    }
    if (input.includes('/reviews')) {
      return Response.json({ reviews: [], count: 0, averageRating: null });
    }
    return Response.json({ items: [place], total: 1 });
  });
  vi.stubGlobal('fetch', fetcher);

  render(
    <FeatureProvider>
      <I18nProvider>
        <PlannerHeader onPlanner={vi.fn()} onOpen={vi.fn()} />
        <Profile tripCount={0} onTrips={vi.fn()} />
        <Panel />
      </I18nProvider>
    </FeatureProvider>,
  );

  // Starts in English across all views
  expect(screen.getByRole('button', { name: 'Switch to Tiếng Việt' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Restaurant' })).toBeVisible();

  // Open place details so DiscoveryReviewsSection is mounted alongside ExploreDiscoveryPanel
  fireEvent.click(await screen.findByRole('button', { name: 'Details for Café Hà Nội' }));
  expect(await screen.findByRole('heading', { name: 'Café Hà Nội' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Contact' })).toBeVisible();
  expect(await screen.findByRole('heading', { name: 'Public Reviews & Summary' })).toBeVisible();

  // Toggle from ExploreDiscoveryPanel's toolbar button -> updates Explore, Reviews, PlannerHeader, and Profile
  const exploreToggle = screen.getAllByRole('button', { name: 'Tiếng Việt' })[1];
  fireEvent.click(exploreToggle);

  expect(localStorage.getItem('vivu.language')).toBe('vi');
  expect(screen.getByRole('button', { name: 'Switch to English' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Khám phá' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Tài khoản & Tùy chọn du lịch' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Tiếng Việt' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(screen.getByRole('heading', { name: 'Liên hệ' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Đánh giá công khai & Tóm tắt' })).toBeVisible();

  // Toggle back to English via PlannerHeader -> updates Header, Profile, Explore & Reviews too
  fireEvent.click(screen.getByRole('button', { name: 'Switch to English' }));

  expect(localStorage.getItem('vivu.language')).toBe('en');
  expect(screen.getByRole('button', { name: 'Explore' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Account & Travel Preferences' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'English', pressed: true })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Contact' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Public Reviews & Summary' })).toBeVisible();

  // Toggle from Profile -> updates Explore & Reviews too
  fireEvent.click(screen.getByRole('button', { name: 'Tiếng Việt', pressed: false }));
  expect(screen.getByRole('heading', { name: 'Liên hệ' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Đánh giá công khai & Tóm tắt' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Quay lại kết quả' })).toBeVisible();
});
