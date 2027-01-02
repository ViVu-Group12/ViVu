import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { I18nContext } from '../src/i18n/useI18n';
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
  expect(document.querySelector('.explore-photo-fallback img.explore-detail-photo')).toBeTruthy();
  expect(document.querySelector('.explore-detail img[src="/catalog/cafe-ha-noi.jpg"]')).toBeNull();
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

const mapped = {
  id: 'goong-1',
  category: 'restaurant',
  name: 'Alternate name',
  address: 'Hanoi',
  catalog: place,
};
const other = { id: 'goong-2', category: 'restaurant', name: 'Other branch', address: 'Hanoi' };
function submit(text: string) {
  const input = screen.getByRole('searchbox', { name: 'Search places' });
  fireEvent.change(input, { target: { value: text } });
  fireEvent.submit(input.closest('form')!);
}

it('US009 uses the global language and retains one active query while Goong is unavailable', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.includes('/maps/')) return new Response(null, { status: 429 });
      return Response.json({ items: url.endsWith('regions') ? [] : [place], total: 1 });
    }),
  );
  const view = (language: 'en' | 'vi') => (
    <I18nContext.Provider
      value={{
        language,
        setLanguage: vi.fn(),
        toggleLanguage: vi.fn(),
        pick: (a, b) => (language === 'vi' ? b : a),
      }}
    >
      <Panel />
    </I18nContext.Provider>
  );
  const { rerender } = render(view('en'));
  expect(screen.queryByRole('button', { name: /Map search|Tiếng Việt/ })).toBeNull();
  expect(screen.getAllByRole('searchbox')).toHaveLength(1);
  submit('cafe ha noi');
  expect(await screen.findByText(/Goong search unavailable/)).toBeVisible();
  expect(await screen.findByRole('button', { name: 'Details for Café Hà Nội' })).toBeVisible();
  rerender(view('vi'));
  expect(screen.getByRole('searchbox', { name: 'Tìm địa điểm' })).toHaveValue('cafe ha noi');
  expect(screen.getByRole('button', { name: 'Chi tiết Café Hà Nội' })).toBeVisible();
});

it('US009 deduplicates a confirmed later page, retains metadata, filters resolved cards and opens pure Goong', async () => {
  const fetcher = vi.fn(async (url: string) => {
    if (url.includes('/maps/places?')) return Response.json({ items: [mapped, other] });
    if (url.endsWith('/goong-2'))
      return Response.json({ ...other, lat: 21, lng: 105, source: 'Goong' });
    if (url.endsWith(place.id)) return Response.json(place);
    if (url.includes('/records?'))
      return Response.json({ items: url.includes('page=2') ? [place] : [], total: 9 });
    return Response.json({ items: [] });
  });
  vi.stubGlobal('fetch', fetcher);
  render(<Panel />);
  submit('cafe');
  const button = { name: 'Details for Café Hà Nội' };
  await screen.findByRole('button', button);
  expect(screen.queryByText('Alternate name')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByText('2 / 3');
  await screen.findByText('These places already appeared on the first page.');
  expect(screen.queryByRole('button', button)).toBeNull();
  expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
  await screen.findByText('1 / 3');
  expect(screen.getAllByRole('button', button)).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', button));
  expect(await screen.findByRole('link', { name: 'Open in Goong Maps' })).toHaveAttribute(
    'href',
    'https://maps.goong.io/?pid=goong-1',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Back to results' }));
  fireEvent.click(screen.getByRole('button', { name: 'Hotel' }));
  await waitFor(() => expect(screen.queryByRole('button', button)).toBeNull());
  fireEvent.click(screen.getByRole('button', { name: 'Details for Other branch' }));
  expect(await screen.findByText('Data source: Goong')).toBeVisible();
  expect(screen.getByText(/ViVu reviews are unavailable/)).toBeVisible();
  expect(fetcher.mock.calls.some(([url]) => url.includes('explore=true'))).toBe(true);
});

it('US009 ignores late autocomplete after another search and keeps catalog results when resolution fails', async () => {
  let release!: (response: Response) => void;
  const slow = new Promise<Response>((resolve) => {
    release = resolve;
  });
  const fetcher = vi.fn(async (url: string) => {
    if (url.includes('/maps/places?'))
      return url.includes('q=first') ? slow : new Response(null, { status: 502 });
    return Response.json(url.endsWith('regions') ? { items: [] } : { items: [place], total: 1 });
  });
  vi.stubGlobal('fetch', fetcher);
  render(<Panel />);
  submit('first');
  await waitFor(() =>
    expect(fetcher.mock.calls.some(([url]) => url.includes('places?q=first'))).toBe(true),
  );
  submit('second');
  await screen.findByRole('button', { name: 'Retry Goong' });
  release(Response.json({ items: [other] }));
  expect(await screen.findByRole('button', { name: 'Details for Café Hà Nội' })).toBeVisible();
  expect(screen.queryByText('Other branch')).toBeNull();
});

it('US009 preserves the Goong detail and retry when the catalog request fails', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('regions')) return Response.json({ items: [] });
      if (url.includes('/maps/places?')) return Response.json({ items: [other] });
      if (url.endsWith('/goong-2'))
        return Response.json({ ...other, lat: 21, lng: 105, source: 'Goong' });
      return new Response(null, { status: 503 });
    }),
  );
  render(<Panel />);
  submit('branch');
  expect(await screen.findByText('Could not load places.')).toBeVisible();
  fireEvent.click(await screen.findByRole('button', { name: 'Details for Other branch' }));
  await screen.findByText('Data source: Goong');
  fireEvent.click(screen.getByRole('button', { name: 'Back to results' }));
  expect(screen.getByRole('button', { name: 'Retry' })).toBeVisible();
});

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
  expect(screen.getByRole('heading', { name: 'Contact Information' })).toBeVisible();
  expect(await screen.findByRole('heading', { name: 'Public Reviews & Summary' })).toBeVisible();

  // Explore has no language control of its own, so the header changes every view.
  expect(screen.getAllByRole('button', { name: 'Tiếng Việt' })).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Switch to Tiếng Việt' }));

  expect(localStorage.getItem('vivu.language')).toBe('vi');
  expect(screen.getByRole('button', { name: 'Switch to English' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Khám phá' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Tài khoản & Tùy chọn du lịch' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Tiếng Việt' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(screen.getByRole('heading', { name: 'Thông tin liên hệ' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Đánh giá công khai & Tóm tắt' })).toBeVisible();

  // Toggle back to English via PlannerHeader -> updates Header, Profile, Explore & Reviews too
  fireEvent.click(screen.getByRole('button', { name: 'Switch to English' }));

  expect(localStorage.getItem('vivu.language')).toBe('en');
  expect(screen.getByRole('button', { name: 'Explore' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Account & Travel Preferences' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'English', pressed: true })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Contact Information' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Public Reviews & Summary' })).toBeVisible();

  // Toggle from Profile -> updates Explore & Reviews too
  fireEvent.click(screen.getByRole('button', { name: 'Tiếng Việt', pressed: false }));
  expect(screen.getByRole('heading', { name: 'Thông tin liên hệ' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Đánh giá công khai & Tóm tắt' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Quay lại kết quả' })).toBeVisible();
});
