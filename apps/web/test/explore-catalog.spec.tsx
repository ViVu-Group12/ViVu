import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { ExploreDiscoveryPanel } from '../src/explore/ExploreDiscoveryPanel';

afterEach(() => vi.unstubAllGlobals());

const place = {
  id: 'gp-test',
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
    if (input.endsWith('/gp-test')) return Response.json(place);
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
  fireEvent.click(button);
  const heading = await screen.findByRole('heading', { name: 'Café Hà Nội' });
  expect(heading).toHaveFocus();
  expect(screen.getByRole('link', { name: 'Open website' })).toHaveAttribute(
    'href',
    'https://example.com/',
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
