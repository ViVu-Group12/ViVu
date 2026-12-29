import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { Discovery } from '../src/discovery/Discovery';

const filter = { region: 'Đà Nẵng', interests: ['CULTURE'] };
const museum = {
  id: 'museum',
  kind: 'DESTINATION',
  name: 'Bảo tàng Điêu khắc Chăm',
  region: 'Đà Nẵng',
  match: 'MATCH',
  unknown: [],
  evidence: [],
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=museum',
};

describe('US019 discovery surface', () => {
  afterEach(() => vi.unstubAllGlobals());

  function submitQuestion(query: string) {
    fireEvent.change(screen.getByLabelText('Natural-language search'), {
      target: { value: query },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
  }

  const emptyResult = {
    status: 'no_matches',
    interpretedFilters: { excludedAllergens: ['shrimp'] },
    requiresClarification: false,
    items: [],
    warnings: [],
    blocks: [],
  };

  it.each([false, true])(
    'keeps visible exclusions at the first Ask (manual search first: %s)',
    async (manualFirst) => {
      const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => ({
        ok: true,
        json: async (): Promise<unknown> => emptyResult,
      }));
      vi.stubGlobal('fetch', fetchMock);
      render(<Discovery anchor="" onUseArea={vi.fn()} />);
      fireEvent.change(screen.getByLabelText('Allergens to exclude'), {
        target: { value: 'shrimp' },
      });
      const manual = screen.getByRole('button', { name: 'Search with these filters' });
      if (manualFirst) {
        fireEvent.click(manual);
        await waitFor(() => expect(manual).toBeEnabled());
      }
      submitQuestion('Tìm đặc sản Hải Phòng');
      await waitFor(() => expect(manual).toBeEnabled());
      const payload = JSON.parse(String(fetchMock.mock.lastCall?.[1].body));
      expect(payload).toMatchObject({
        mode: 'natural',
        confirmedFilters: { excludedAllergens: ['shrimp'] },
      });
      expect(payload).not.toHaveProperty('previousQuery');
    },
  );

  it('retains filters from a 503 and requires a missing allergen before manual fallback', async () => {
    const fetchMock = vi
      .fn(async (_url: string, _init: RequestInit) => ({
        ok: true,
        status: 200,
        json: async (): Promise<unknown> => emptyResult,
      }))
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: async () => ({
          ...emptyResult,
          status: 'unavailable',
          interpretedFilters: { region: 'Đà Nẵng', excludedAllergens: ['shrimp'] },
          requiresClarification: true,
          blocks: [{ type: 'question', field: 'allergen', text: 'Which allergen is missing?' }],
        }),
      });
    vi.stubGlobal('fetch', fetchMock);
    render(<Discovery anchor="Đà Nẵng" onUseArea={vi.fn()} />);
    submitQuestion('I have another allergy');
    await screen.findByText('Which allergen is missing?');
    expect(screen.getByLabelText('Search area')).toHaveValue('Đà Nẵng');
    const manual = screen.getByRole('button', { name: 'Search with these filters' });
    fireEvent.click(manual);
    expect(screen.getByText(/Enter the allergen to exclude/)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fireEvent.change(screen.getByLabelText('Allergens to exclude'), {
      target: { value: 'shrimp, milk' },
    });
    fireEvent.click(manual);
    await waitFor(() => expect(manual).toBeEnabled());
    expect(JSON.parse(String(fetchMock.mock.lastCall?.[1].body))).toMatchObject({
      mode: 'manual',
      confirmedFilters: { region: 'Đà Nẵng', excludedAllergens: ['shrimp', 'milk'] },
    });
  });

  it('hands a result from manual filters to the map and unsaved Trip form (AC06, AC09)', async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url.endsWith('/v1/me')
        ? {
            ok: true,
            json: async () => ({
              id: 'traveler',
              displayName: 'Traveler',
              email: 'traveler@example.org',
              role: 'TRAVELER',
            }),
          }
        : url.endsWith('/trips')
          ? { ok: true, json: async () => ({ items: [] }) }
          : {
              ok: true,
              json: async () => ({
                status: 'results',
                interpretedFilters: filter,
                requiresClarification: false,
                items: [museum],
                warnings: [],
                blocks: [{ type: 'places', interest: 'CULTURE', ids: ['museum'] }],
              }),
            },
    );
    vi.stubGlobal('fetch', fetchMock);
    history.replaceState(null, '', '#explore');
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: 'Open Trip Assistant' }));
    const assistant = screen.getByRole('complementary', { name: 'Trip Assistant' });
    fireEvent.click(within(assistant).getByText('Editable filters'));
    fireEvent.change(within(assistant).getByLabelText('Search area'), {
      target: { value: 'Đà Nẵng' },
    });
    fireEvent.click(within(assistant).getByRole('button', { name: 'Search with these filters' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Select on map' }));
    const map = screen.getByRole('complementary', { name: 'Map selection' });
    expect(within(map).getByRole('link', { name: 'Open on Google Maps' })).toHaveAttribute(
      'href',
      museum.mapsUrl,
    );
    fireEvent.click(within(map).getByRole('button', { name: 'Use area in Trip form' }));
    expect(screen.getByLabelText('Destination')).toHaveValue('Đà Nẵng');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/discovery/search',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'X-Vivu-Request': '1' }),
      }),
    );
    expect(fetchMock.mock.calls.filter(([url]) => url === '/api/trips')).toHaveLength(1);
    history.replaceState(null, '', location.pathname);
  });
});

it('uses AI-populated controls for the next manual search', async () => {
  const response = {
    status: 'results',
    interpretedFilters: { region: 'Đà Nẵng', kind: 'DESTINATION' },
    requiresClarification: false,
    items: [],
    warnings: [],
    blocks: [],
  };
  const requests = vi.fn(async () => Response.json(response));
  vi.stubGlobal('fetch', requests);
  render(<Discovery anchor="" onUseArea={vi.fn()} />);
  fireEvent.change(screen.getByLabelText('Natural-language search'), {
    target: { value: 'Find places in Da Nang' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
  await waitFor(() => expect(screen.getByLabelText('Search area')).toHaveValue('Đà Nẵng'));
  fireEvent.change(screen.getByLabelText('Search area'), { target: { value: 'Hội An' } });
  fireEvent.click(screen.getByRole('button', { name: 'Search with these filters' }));
  await waitFor(() => expect(requests).toHaveBeenCalledTimes(2));
  const init = requests.mock.calls.at(-1) as unknown as [unknown, RequestInit];
  expect(JSON.parse(String(init[1].body))).toMatchObject({
    mode: 'manual',
    confirmedFilters: { region: 'Hội An', kind: 'DESTINATION' },
  });
});
