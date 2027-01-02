import { createRef } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { CatalogPlace } from '../src/explore/catalogPlace';
import { UnifiedPlaceDetail } from '../src/explore/UnifiedPlaceDetail';
import type { SelectedPlace } from '../src/map/goong';

vi.mock('../src/reviews/CatalogReviews', () => ({
  CatalogReviews: ({ recordId, recordName }: { recordId: string; recordName: string }) => (
    <div data-testid="live-reviews">{`${recordId}|${recordName}`}</div>
  ),
}));

const catalogPlace: CatalogPlace = {
  id: 'c33a0000-0000-4000-8000-000000000099',
  kind: 'RESTAURANT',
  name: 'Café Hà Nội',
  region: 'Hà Nội',
  address: '1 Tràng Tiền',
  lat: 21.03,
  lng: 105.85,
  indicativePrice: '45000',
  rating: null,
  updatedAt: '2026-01-21T18:00:00Z',
  websiteUrl: 'https://example.com/',
  phone: '+842412345678',
  evidence: [
    { sourceId: 'curated:cafe-ha-noi', url: 'https://source.example/cafe', observedAt: null },
  ],
  photoUrls: ['https://images.example/first.jpg', 'https://images.example/second.jpg'],
  menuItems: [
    { name: 'Phở bò', priceVnd: '65000' },
    { name: 'Trà đá', priceVnd: 0 },
  ],
  ingredientKnowledge: 'PARTIAL',
  crossContactKnowledge: 'UNKNOWN',
  knownIngredients: ['rice noodles', 'beef'],
  knownAllergens: ['fish'],
};
const unknownPlace: CatalogPlace = {
  ...catalogPlace,
  indicativePrice: null,
  updatedAt: null,
  websiteUrl: null,
  phone: null,
  evidence: [],
  photoUrls: [],
  menuItems: [],
  ingredientKnowledge: 'UNKNOWN',
  knownIngredients: [],
  knownAllergens: [],
};
const goongPlace: SelectedPlace = {
  id: 'goong/1+',
  name: 'Quán Goong',
  address: '2 Lê Lợi, Đà Nẵng',
  category: 'cafe',
  lat: 16.06,
  lng: 108.22,
  source: 'Goong',
};

const fetcher = vi.fn();

beforeEach(() => {
  fetcher.mockReset();
  vi.stubGlobal('fetch', fetcher);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function show(
  place: CatalogPlace | SelectedPlace,
  options: Partial<React.ComponentProps<typeof UnifiedPlaceDetail>> = {},
) {
  return render(
    <UnifiedPlaceDetail
      place={place}
      language={0}
      heading={createRef<HTMLHeadingElement>()}
      onBack={() => undefined}
      {...options}
    />,
  );
}

const facts = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('.explore-facts dd')).map((node) => node.textContent);

it('shows catalog sections in order and mounts live reviews with the catalog UUID', () => {
  const { container } = show(catalogPlace);

  expect(screen.getByRole('heading', { name: 'Café Hà Nội' })).toHaveFocus();
  expect(screen.getAllByRole('heading', { level: 3 }).map((node) => node.textContent)).toEqual([
    'Source & basic information',
    'Ingredients & Allergy Safety',
    'Indicative Menu',
    'Contact Information',
  ]);
  expect(container.querySelector('.explore-kind-badge')).toHaveTextContent('Restaurant');
  expect(screen.getByText('Hà Nội · 1 Tràng Tiền')).toBeVisible();
  expect(facts(container)).toEqual(['45,000 VND', 'Unknown', '22/01/2026']);
  expect(screen.getByRole('link', { name: 'Official catalog source' })).toHaveAttribute(
    'href',
    'https://source.example/cafe',
  );
  expect(screen.getByTestId('live-reviews')).toHaveTextContent(
    `${catalogPlace.id}|${catalogPlace.name}`,
  );
  expect(container.querySelector('.unified-detail')?.lastElementChild).toBe(
    screen.getByTestId('live-reviews'),
  );
});

it('returns to results and sends only the name and coordinates to the Trip draft', () => {
  const onBack = vi.fn();
  const onAddPlace = vi.fn();
  show(catalogPlace, { onBack, onAddPlace });

  fireEvent.click(screen.getByRole('button', { name: 'Back to results' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add to Trip' }));

  expect(onBack).toHaveBeenCalledTimes(1);
  expect(onAddPlace).toHaveBeenCalledTimes(1);
  expect(onAddPlace).toHaveBeenCalledWith({ name: 'Café Hà Nội', lat: 21.03, lng: 105.85 });
});

it('offers Add to Trip only with a handler and a valid position', () => {
  const { rerender } = show(catalogPlace);
  expect(screen.queryByRole('button', { name: 'Add to Trip' })).toBeNull();

  const onAddPlace = vi.fn();
  rerender(
    <UnifiedPlaceDetail
      place={{ ...catalogPlace, lat: Number.NaN }}
      language={0}
      heading={createRef<HTMLHeadingElement>()}
      onBack={() => undefined}
      onAddPlace={onAddPlace}
    />,
  );
  const button = screen.getByRole('button', { name: 'Add to Trip' });
  expect(button).toBeDisabled();
  expect(screen.getByText(/no valid map position/)).toBeVisible();
  fireEvent.click(button);
  expect(onAddPlace).not.toHaveBeenCalled();
});

it('tries the next photo after a failure, then shows the neutral placeholder', () => {
  const { container } = show(catalogPlace);
  const photo = () => screen.queryByRole('img', { name: 'Photo of Café Hà Nội' });

  expect(photo()).toHaveAttribute('src', 'https://images.example/first.jpg');
  fireEvent.error(photo()!);
  expect(photo()).toHaveAttribute('src', 'https://images.example/second.jpg');
  fireEvent.error(photo()!);
  expect(photo()).toBeNull();
  expect(container.querySelector('.explore-photo-fallback')).toHaveTextContent('No photo yet');
});

it('renders a local catalog JPEG and preserves indicative menu price text', () => {
  show({
    ...catalogPlace,
    photoUrls: ['/catalog/meat-plus-ho-tay.jpg'],
    menuItems: [{ name: 'Sample dish', priceVnd: null, priceReference: '~405.000đ' }],
  });
  expect(screen.getByRole('img', { name: 'Photo of Café Hà Nội' })).toHaveAttribute(
    'src',
    '/catalog/meat-plus-ho-tay.jpg',
  );
  expect(screen.getByText('~405.000đ')).toBeVisible();
});

it('rejects unsafe photo URLs and paths outside the catalog', () => {
  const { container } = show({
    ...catalogPlace,
    photoUrls: [
      'http://images.example/a.jpg',
      '/catalog/../a.jpg',
      '//example.com/a.jpg',
      '/catalog/a.jpg?x',
      'javascript:alert(1)',
    ],
  });
  expect(container.querySelector('.explore-photo-fallback .explore-detail-photo')).toBeTruthy();
  expect(screen.getByText('No photo yet')).toBeVisible();
});

it('formats menu prices and keeps a missing price distinct from a free item', () => {
  const { container } = show({
    ...catalogPlace,
    menuItems: [...catalogPlace.menuItems!, { name: 'Món theo mùa', priceVnd: '' }],
  });
  const items = Array.from(container.querySelectorAll<HTMLElement>('.explore-menu-list li'));
  expect(items).toHaveLength(3);
  expect(within(items[0]).getByText('65,000 VND')).toBeVisible();
  expect(within(items[1]).getByText('0 VND')).toBeVisible();
  expect(within(items[2]).getByText('Price unknown')).toBeVisible();
});

it('marks partial safety information as incomplete without claiming a place is safe', () => {
  const { container } = show(catalogPlace);
  const safety = container.querySelector<HTMLElement>('.explore-safety-box')!;
  expect(safety).toHaveTextContent('rice noodles, beef (incomplete information');
  expect(within(safety).getByText('fish')).toBeVisible();
  expect(safety).toHaveTextContent('This list may not cover every allergen.');
  expect(safety).not.toHaveTextContent('No information available.');
});

it('does not treat recorded cross-contact information as a safety guarantee', () => {
  show({ ...unknownPlace, crossContactKnowledge: 'KNOWN' });
  expect(screen.getByText('Information is recorded, but safety is not confirmed.')).toBeVisible();
});

it('shows every missing catalog value as unknown', () => {
  const { container } = show(unknownPlace);
  expect(facts(container)).toEqual(['Unknown', 'Unknown', 'Unknown']);
  expect(
    Array.from(container.querySelectorAll('.explore-safety-box dd')).map(
      (node) => node.textContent,
    ),
  ).toEqual(['Unknown', 'Unknown', 'Unknown']);
  expect(screen.getByText(/No information available\./)).toBeVisible();
  expect(screen.getByText('Menu unknown.')).toBeVisible();
  expect(screen.getByText('No verified website.')).toBeVisible();
  expect(screen.getByText('No verified phone number.')).toBeVisible();
  expect(screen.getByText('Source link unavailable.')).toBeVisible();
  expect(screen.queryByRole('link')).toBeNull();
});

it('omits the menu for a hotel without menu items', () => {
  show({ ...unknownPlace, kind: 'HOTEL' });
  expect(screen.queryByRole('heading', { name: 'Indicative Menu' })).toBeNull();
});

it('opens safe contacts externally and links Goong only for a confirmed ID', () => {
  const { rerender } = show(catalogPlace);
  const website = screen.getByRole('link', { name: 'Open website' });
  expect(website).toHaveAttribute('href', 'https://example.com/');
  expect(website).toHaveAttribute('target', '_blank');
  expect(website).toHaveAttribute('rel', 'noopener noreferrer');
  expect(screen.getByRole('link', { name: 'Call +842412345678' })).toHaveAttribute(
    'href',
    'tel:+842412345678',
  );
  expect(screen.getByText(/does not provide internal booking or payment/)).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Open in Goong Maps' })).toBeNull();

  rerender(
    <UnifiedPlaceDetail
      place={catalogPlace}
      language={0}
      heading={createRef<HTMLHeadingElement>()}
      onBack={() => undefined}
      goongId="goong/confirmed+"
    />,
  );
  expect(screen.getByRole('link', { name: 'Open in Goong Maps' })).toHaveAttribute(
    'href',
    'https://maps.goong.io/?pid=goong%2Fconfirmed%2B',
  );
});

it('withholds unsafe contact and source links', () => {
  show({
    ...catalogPlace,
    websiteUrl: 'javascript:alert(1)',
    phone: '123;ext=9',
    evidence: [{ sourceId: 'curated:bad', url: 'data:text/html,x', observedAt: null }],
  });
  expect(screen.getByText('No verified website.')).toBeVisible();
  expect(screen.getByText('No verified phone number.')).toBeVisible();
  expect(screen.getByText('Source link unavailable.')).toBeVisible();
  expect(screen.queryByRole('link')).toBeNull();
});

it('labels Provider information separately from the official catalog source', () => {
  show({
    ...catalogPlace,
    evidence: [
      ...catalogPlace.evidence,
      {
        sourceId: 'provider:listing-1',
        url: 'https://provider.example/',
        observedAt: '2026-02-01T00:00:00Z',
      },
    ],
  });
  expect(screen.getByRole('link', { name: 'Official catalog source' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Provider-submitted listing' })).toBeVisible();
  expect(screen.getByText(/Collected 01\/02\/2026/)).toBeVisible();
});

it('uses the same layout for a Goong place without reviews or invented facts', () => {
  const onAddPlace = vi.fn();
  const { container } = show(goongPlace, { onAddPlace });

  expect(screen.getAllByRole('heading', { level: 3 }).map((node) => node.textContent)).toEqual([
    'Source & basic information',
    'Ingredients & Allergy Safety',
    'Indicative Menu',
    'Contact Information',
    'Public Reviews & Summary',
  ]);
  expect(container.querySelector('.explore-kind-badge')).toHaveTextContent('Place');
  expect(screen.getByText('2 Lê Lợi, Đà Nẵng')).toBeVisible();
  expect(screen.getByText('Goong category: cafe')).toBeVisible();
  expect(screen.getByText(/not in the ViVu catalog/)).toBeVisible();
  expect(facts(container)).toEqual(['Unknown', 'Unknown', 'Unknown']);
  expect(screen.getByText('Menu unknown.')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Open in Goong Maps' })).toHaveAttribute(
    'href',
    'https://maps.goong.io/?pid=goong%2F1%2B',
  );
  expect(screen.getByText(/ViVu reviews are unavailable for this place/)).toBeVisible();
  expect(screen.queryByTestId('live-reviews')).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Add to Trip' }));
  expect(onAddPlace).toHaveBeenCalledWith({ name: 'Quán Goong', lat: 16.06, lng: 108.22 });
});

it.each([
  ['restaurant', 'Nhà hàng'],
  ['hotel', 'Khách sạn'],
  ['', 'Địa điểm'],
])('translates the Goong %s category and detail labels to Vietnamese', (category, label) => {
  const { container } = show(
    { ...goongPlace, category },
    { language: 1, onAddPlace: () => undefined },
  );
  expect(container.querySelector('.explore-kind-badge')).toHaveTextContent(label);
  expect(screen.getByRole('button', { name: 'Quay lại kết quả' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Thêm vào chuyến đi' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Mở trong Goong Maps' })).toBeVisible();
  expect(facts(container)).toEqual(['Chưa rõ', 'Chưa rõ', 'Chưa rõ']);
  expect(screen.getByText(/Chưa thể xem đánh giá ViVu/)).toBeVisible();
});

it('moves focus to the new heading when another place is opened', () => {
  const heading = createRef<HTMLHeadingElement>();
  const { rerender } = show(catalogPlace, { heading });
  screen.getByRole('button', { name: 'Back to results' }).focus();
  rerender(
    <UnifiedPlaceDetail
      place={goongPlace}
      language={0}
      heading={heading}
      onBack={() => undefined}
    />,
  );
  expect(screen.getByRole('heading', { name: 'Quán Goong' })).toHaveFocus();
});
