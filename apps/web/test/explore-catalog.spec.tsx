import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { ExploreDiscoveryPanel } from '../src/explore/ExploreDiscoveryPanel';
import { DemoDiscoveryReviews } from '../src/explore/DemoDiscoveryReviews';

afterEach(() => vi.unstubAllGlobals());

const placeId = 'c33a0000-0000-4000-8000-000000000099';
const place = {
  id: placeId,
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

function Panel({
  onAddPlace,
}: {
  onAddPlace?: (place: { name: string; lat?: number; lng?: number }) => void;
} = {}) {
  const [selectedId, onSelect] = useState<string | null>(null);
  return (
    <ExploreDiscoveryPanel
      header={null}
      selectedId={selectedId}
      onSelect={onSelect}
      onPlaces={onPlaces}
      onAddPlace={onAddPlace}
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
  expect(screen.queryByRole('button', { name: /Map search|Tìm trên bản đồ/i })).toBeNull();
  fireEvent.click(button);
  const heading = await screen.findByRole('heading', { name: 'Café Hà Nội' });
  expect(heading).toHaveFocus();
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

it('passes catalog coordinates when adding a curated place to a trip', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => {
      if (input.endsWith('/regions')) return Response.json({ items: [place.region] });
      if (input.endsWith(`/${placeId}`)) return Response.json(place);
      return Response.json({ items: [place], total: 1 });
    }),
  );
  const onAddPlace = vi.fn();
  render(<Panel onAddPlace={onAddPlace} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Details for Café Hà Nội' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Add to Trip' }));
  expect(onAddPlace).toHaveBeenCalledWith({
    name: place.name,
    lat: place.lat,
    lng: place.lng,
  });
});
