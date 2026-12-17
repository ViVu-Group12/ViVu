import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FeatureProvider } from '../src/trips/FeatureNotice';
import { VietnamMapProvider } from '../src/map/PersistentVietnamMap';
import { Explore } from '../src/trips/Discovery';

function renderExplore(open = true) {
  const onUseDiscoveryArea = vi.fn();
  const view = render(
    <FeatureProvider>
      <VietnamMapProvider>
        <Explore
          onDetails={vi.fn()}
          onExplore={vi.fn()}
          onItinerary={vi.fn()}
          onAdd={vi.fn()}
          onUseDiscoveryArea={onUseDiscoveryArea}
        />
      </VietnamMapProvider>
    </FeatureProvider>,
  );
  if (!open) return { ...view, onUseDiscoveryArea };
  // Open both Explore search and Filters & place details so shared controls are visible together.
  fireEvent.click(screen.getByRole('button', { name: 'Expand places panel' }));
  fireEvent.click(screen.getByRole('button', { name: 'Filters & place details' }));
  return { ...view, onUseDiscoveryArea };
}

function catalogPlace(overrides: Record<string, unknown> = {}) {
  return {
    id: 'c33a0000-0000-4000-8000-000000000002',
    kind: 'DESTINATION',
    name: 'Bảo tàng Mỹ thuật Đà Nẵng',
    region: 'Đà Nẵng',
    address: '78 Lê Duẩn, Hải Châu, Đà Nẵng',
    lat: 16.0711,
    lng: 108.2177,
    indicativePrice: '20000',
    rating: null,
    updatedAt: null,
    websiteUrl: null,
    phone: null,
    evidence: [
      { sourceId: 'curated:fine-arts', url: 'https://danangfantasticity.com', observedAt: null },
    ],
    ...overrides,
  };
}

describe('Shared Explore AI + manual catalog controls (PR #71)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('opens the original controls from chat, preserves the search during questions and follows manual edits', async () => {
    const query = 'I want to find a restaurant in Da Nang for people who allergy to crab';
    const requests: RequestInit[] = [];
    const filters = { kind: 'RESTAURANT', region: 'Đà Nẵng', excludedAllergens: ['crab'] };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: RequestInit) => {
        if (!url.endsWith('/discovery/search')) return Response.json({ items: [], total: 0 });
        requests.push(init);
        const info = requests.length === 2;
        return Response.json({
          status: info ? 'information' : 'no_matches',
          interpretedFilters: info ? { region: 'Paris' } : filters,
          items: [],
          warnings: [],
          requiresClarification: false,
          blocks: info
            ? [
                {
                  type: 'sources',
                  items: [
                    {
                      title: 'Travel guide',
                      url: 'https://example.org',
                      excerpt: 'An answer',
                      sourceId: 'guide',
                    },
                  ],
                },
              ]
            : [],
        });
      }),
    );
    renderExplore(false);
    const chat = within(screen.getByRole('complementary', { name: 'Trip Assistant' }));
    function send(value: string) {
      fireEvent.change(chat.getByLabelText('Natural-language search'), { target: { value } });
      fireEvent.click(chat.getByRole('button', { name: 'Ask' }));
    }
    send(query);
    const panel = within(await screen.findByRole('region', { name: 'Explore filters' }));
    expect(panel.getByLabelText('Search places')).toHaveValue('Đà Nẵng');
    expect(panel.getByLabelText('Region')).toHaveValue('Đà Nẵng');
    for (const name of ['Restaurant', 'Shellfish allergy'])
      expect(panel.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
    expect(panel.queryByRole('button', { name: 'crab' })).toBeNull();
    expect(chat.getByText(query)).toBeVisible();
    expect(chat.getByText(/shellfish/i)).toBeVisible();
    expect(chat.queryByText('Editable filters')).toBeNull();
    send('When does the Louvre open?');
    expect(await chat.findByRole('link', { name: 'Travel guide' })).toBeVisible();
    expect(panel.getByLabelText('Region')).toHaveValue('Đà Nẵng');
    expect(panel.getByText(/No results with verified/)).toBeVisible();
    fireEvent.change(panel.getByLabelText('Maximum price (VND)'), { target: { value: '200000' } });
    fireEvent.click(panel.getByRole('button', { name: 'Apply price' }));
    send('Show more');
    await waitFor(() => expect(requests).toHaveLength(3));
    const body = JSON.parse(String(requests[2].body));
    expect(body.confirmedFilters).toMatchObject({ ...filters, priceLimit: 200000 });
    expect(body.confirmedFilters.terms).toBeUndefined();
    const shellfish = panel.getByRole('button', { name: 'Shellfish allergy' });
    fireEvent.click(shellfish);
    expect(shellfish).toHaveAttribute('aria-pressed', 'false');
    send('Only restaurants');
    await waitFor(() => expect(requests).toHaveLength(4));
    const updated = JSON.parse(String(requests[3].body));
    expect(updated.confirmedFilters.excludedAllergens).toBeUndefined();
    expect(updated.previousQuery).toBeUndefined();
  });

  it('populates visible manual controls from AI, deduplicates results, supports manual edits/pagination reset, and preserves exclusions on follow-up', async () => {
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input.includes('/v1/discovery/regions')) {
        return Response.json({ items: ['Hội An', 'Đà Nẵng'] });
      }
      if (input.includes('/v1/discovery/records')) {
        const url = new URL(input, 'http://localhost');
        if (url.searchParams.get('excludedAllergens')) {
          return Response.json({ items: [], total: 0 });
        }
        if (url.searchParams.get('region') === 'Hội An') {
          return Response.json({
            items: [
              catalogPlace({
                id: 'c33a0000-0000-4000-8000-000000000003',
                name: 'Phố cổ Hội An',
                region: 'Hội An',
                indicativePrice: '80000',
              }),
            ],
            total: 1,
          });
        }
        return Response.json({
          items: [
            catalogPlace({ id: 'c33a0000-0000-4000-8000-000000000001', name: 'Museum 1' }),
            catalogPlace({ id: 'c33a0000-0000-4000-8000-000000000002', name: 'Museum 2' }),
            catalogPlace({ id: 'c33a0000-0000-4000-8000-000000000003', name: 'Museum 3' }),
            catalogPlace({ id: 'c33a0000-0000-4000-8000-000000000004', name: 'Museum 4' }),
          ],
          total: 6,
        });
      }
      if (input.includes('/api/discovery/search')) {
        const body = JSON.parse(String(init?.body ?? '{}'));
        if (body.query?.includes('Đà Nẵng')) {
          return Response.json({
            status: 'unverified',
            interpretedFilters: {
              region: 'Đà Nẵng',
              kind: 'DESTINATION',
              priceLimit: 60000,
              excludedAllergens: ['shrimp'],
            },
            requiresClarification: false,
            clarificationQuestion: null,
            warnings: ['Confirm ingredients with the venue.'],
            blocks: [{ type: 'places', ids: ['c33a0000-0000-4000-8000-000000000002'] }],
            items: [
              {
                id: 'c33a0000-0000-4000-8000-000000000002',
                kind: 'DESTINATION',
                name: 'Bảo tàng Mỹ thuật Đà Nẵng',
                region: 'Đà Nẵng',
                priceVnd: 20000,
                match: 'UNVERIFIED',
                unknown: ['Ingredients and cross-contact'],
                evidence: [
                  {
                    sourceId: 'curated:fine-arts',
                    title: 'Official catalog source',
                    url: 'https://danangfantasticity.com',
                  },
                ],
              },
              {
                // Duplicate identity (same normalized name + region) must be deduplicated in the UI list.
                id: 'google:dup-fine-arts',
                kind: 'DESTINATION',
                name: 'Bảo tàng Mỹ thuật Đà Nẵng',
                region: 'Đà Nẵng',
                provider: 'GOOGLE',
                match: 'UNVERIFIED',
                unknown: ['Ingredients and cross-contact'],
                evidence: [
                  { sourceId: 'google', title: 'Google Maps', url: 'https://maps.google.com/?q=1' },
                ],
              },
            ],
          });
        }
        return Response.json({
          status: 'unverified',
          interpretedFilters: body.confirmedFilters ?? {},
          requiresClarification: false,
          clarificationQuestion: null,
          warnings: [],
          blocks: [],
          items: [],
        });
      }
      return Response.json({ items: [] });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderExplore();
    const panel = screen.getByRole('region', { name: 'Explore filters' });
    const assistant = screen.getByRole('complementary', { name: 'Trip Assistant' });

    // Advance catalog pagination to page 2 first so we can verify pagination resets on new searches.
    await within(panel).findByText('Showing 4 of 6 places');
    fireEvent.click(within(panel).getByRole('button', { name: 'Next' }));
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([u]) => String(u).includes('page=2'))).toBe(true),
    );

    // 1. AI query populates visible manual controls + shows deduplicated active results + discloses active filters.
    fireEvent.change(within(assistant).getByLabelText('Natural-language search'), {
      target: { value: 'Tìm điểm tham quan ở Đà Nẵng dưới 60000 VND, tôi dị ứng tôm' },
    });
    fireEvent.click(within(assistant).getByRole('button', { name: 'Ask' }));

    await waitFor(() => {
      expect(within(panel).getByLabelText('Region')).toHaveValue('Đà Nẵng');
    });
    expect(within(panel).getByLabelText('Maximum price (VND)')).toHaveValue('60000');
    expect(within(panel).getByRole('button', { name: 'Destination' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(panel).getByRole('button', { name: 'Shellfish allergy' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(panel).getByText(/Active filters:/i)).toBeInTheDocument();
    expect(within(panel).getByText('Showing 1 of 1 places')).toBeInTheDocument();
    expect(
      within(panel).getAllByRole('heading', { name: 'Bảo tàng Mỹ thuật Đà Nẵng' }),
    ).toHaveLength(1);

    // 2. Edit manual controls in Explore panel and submit manual catalog search without LLM.
    fireEvent.change(within(panel).getByLabelText('Region'), { target: { value: 'Hội An' } });
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([, init]) => {
          const body = JSON.parse(String(init?.body ?? '{}'));
          return (
            body.mode === 'manual' &&
            body.confirmedFilters.region === 'Hội An' &&
            body.confirmedFilters.excludedAllergens.includes('shrimp')
          );
        }),
      ).toBe(true),
    );
    expect(await within(panel).findByText(/No results with verified ingredient/)).toBeVisible();

    // 3. Follow-up AI query carries current manual filters & preserves mandatory allergen exclusions.
    fireEvent.change(within(assistant).getByLabelText('Natural-language search'), {
      target: { value: 'Tìm thêm quán cà phê' },
    });
    fireEvent.click(within(assistant).getByRole('button', { name: 'Ask' }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.filter(
          ([u, init]) =>
            String(u).includes('/api/discovery/search') &&
            JSON.parse(String(init?.body)).mode === 'natural',
        ),
      ).toHaveLength(2),
    );
    const secondAiCall = fetchMock.mock.calls
      .filter(([u]) => String(u).includes('/api/discovery/search'))
      .at(-1);
    const payload = JSON.parse(String(secondAiCall?.[1]?.body));
    expect(payload.confirmedFilters).toMatchObject({
      region: 'Hội An',
      kind: 'DESTINATION',
      priceLimit: 60000,
      excludedAllergens: ['shrimp'],
    });
  });

  it('retains resolved choices during clarification and ignores stale out-of-order AI responses', async () => {
    let resolveSlowAi!: (value: Response) => void;
    const slowAiPromise = new Promise<Response>((resolve) => {
      resolveSlowAi = resolve;
    });
    let aiCount = 0;
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input.includes('/v1/discovery/regions')) {
        return Response.json({ items: ['Hải Phòng', 'Đà Nẵng'] });
      }
      if (input.includes('/v1/discovery/records')) {
        return Response.json({
          items: [
            catalogPlace({
              id: 'c33a0000-0000-4000-8000-000000000010',
              name: 'Bảo tàng Đà Nẵng (Manual)',
              region: 'Đà Nẵng',
            }),
          ],
          total: 1,
        });
      }
      if (input.includes('/api/discovery/search')) {
        if (JSON.parse(String(init?.body)).mode === 'manual')
          return Response.json({
            status: 'unverified',
            interpretedFilters: {},
            warnings: [],
            blocks: [],
            items: [
              {
                ...catalogPlace({ name: 'Bảo tàng Đà Nẵng (Manual)' }),
                match: 'UNVERIFIED',
                unknown: ['Ingredients and cross-contact'],
              },
            ],
          });
        aiCount += 1;
        if (aiCount === 1) {
          return Response.json({
            status: 'clarification',
            interpretedFilters: {
              cuisineRegion: 'Hải Phòng',
              excludedAllergens: ['shrimp'],
            },
            requiresClarification: true,
            clarificationQuestion: 'Which city or area should I search?',
            warnings: [],
            blocks: [
              { type: 'question', field: 'region', text: 'Which city or area should I search?' },
            ],
            items: [],
          });
        }
        return slowAiPromise;
      }
      return Response.json({ items: [] });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderExplore();
    const panel = screen.getByRole('region', { name: 'Explore filters' });
    const assistant = screen.getByRole('complementary', { name: 'Trip Assistant' });

    // Clarification keeps resolved exclusions in shared controls.
    fireEvent.change(within(assistant).getByLabelText('Natural-language search'), {
      target: { value: 'Tìm đặc sản Hải Phòng, dị ứng tôm' },
    });
    fireEvent.click(within(assistant).getByRole('button', { name: 'Ask' }));
    await within(panel).findByText('Which city or area should I search?');
    expect(within(panel).getByRole('button', { name: 'Shellfish allergy' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Start a slow AI request, then immediately change Region manually in ExploreDiscoveryPanel.
    fireEvent.change(within(assistant).getByLabelText('Reply to continue'), {
      target: { value: 'Ở Hà Nội' },
    });
    fireEvent.click(within(assistant).getByRole('button', { name: 'Ask' }));
    await waitFor(() => expect(aiCount).toBe(2));

    fireEvent.change(within(panel).getByLabelText('Region'), { target: { value: 'Đà Nẵng' } });
    await within(panel).findByRole('heading', { name: 'Bảo tàng Đà Nẵng (Manual)' });

    // Now the stale AI response resolves with region='Hà Nội' — it MUST NOT overwrite manual edit or results.
    resolveSlowAi(
      Response.json({
        status: 'results',
        interpretedFilters: { region: 'Hà Nội', excludedAllergens: [] },
        requiresClarification: false,
        clarificationQuestion: null,
        warnings: [],
        blocks: [],
        items: [
          {
            id: 'stale-hanoi',
            kind: 'DESTINATION',
            name: 'Stale Hanoi Result',
            region: 'Hà Nội',
            match: 'MATCH',
            unknown: [],
            evidence: [],
          },
        ],
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(within(panel).getByLabelText('Region')).toHaveValue('Đà Nẵng');
    expect(within(panel).getByRole('button', { name: 'Shellfish allergy' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(panel).queryByText('Stale Hanoi Result')).toBeNull();
    expect(within(panel).getByRole('heading', { name: 'Bảo tàng Đà Nẵng (Manual)' })).toBeVisible();
  });

  it('keeps editable filters and working manual search on AI failure without mislabeling stale results', async () => {
    let aiCount = 0;
    const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      if (input.includes('/v1/discovery/regions')) {
        return Response.json({ items: ['Đà Nẵng'] });
      }
      if (input.includes('/v1/discovery/records')) {
        return Response.json({
          items: [catalogPlace({ name: 'Manual Catalog Museum' })],
          total: 1,
        });
      }
      if (input.includes('/api/discovery/search')) {
        if (JSON.parse(String(init?.body)).mode === 'manual')
          return Response.json({
            status: 'unverified',
            interpretedFilters: {},
            warnings: [],
            blocks: [],
            items: [
              {
                ...catalogPlace({ name: 'Manual Catalog Museum' }),
                match: 'UNVERIFIED',
                unknown: ['Ingredients and cross-contact'],
              },
            ],
          });
        aiCount += 1;
        if (aiCount === 1) {
          return Response.json({
            status: 'results',
            interpretedFilters: { region: 'Đà Nẵng', excludedAllergens: ['peanut'] },
            requiresClarification: false,
            clarificationQuestion: null,
            warnings: [],
            blocks: [],
            items: [
              {
                id: 'old-ai-place',
                kind: 'DESTINATION',
                name: 'Old AI Place',
                region: 'Đà Nẵng',
                match: 'MATCH',
                unknown: [],
                evidence: [],
              },
            ],
          });
        }
        return Response.json(
          { code: 'UPSTREAM_ERROR', message: 'AI service unavailable.' },
          { status: 500 },
        );
      }
      return Response.json({ items: [] });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderExplore();
    const panel = screen.getByRole('region', { name: 'Explore filters' });
    const assistant = screen.getByRole('complementary', { name: 'Trip Assistant' });

    fireEvent.change(within(assistant).getByLabelText('Natural-language search'), {
      target: { value: 'Đà Nẵng không đậu phộng' },
    });
    fireEvent.click(within(assistant).getByRole('button', { name: 'Ask' }));
    await within(panel).findByRole('heading', { name: 'Old AI Place' });

    // Second AI request fails with 500: stale Old AI Place must NOT remain labeled as results of the failed request.
    fireEvent.change(within(assistant).getByLabelText('Natural-language search'), {
      target: { value: 'Tìm thêm nhà hàng' },
    });
    fireEvent.click(within(assistant).getByRole('button', { name: 'Ask' }));

    await waitFor(() => {
      expect(within(panel).getByRole('alert')).toHaveTextContent('AI service unavailable.');
    });
    expect(within(panel).queryByRole('heading', { name: 'Old AI Place' })).toBeNull();
    // Editable filters stay retained and manual catalog search works immediately.
    expect(within(panel).getByLabelText('Region')).toHaveValue('Đà Nẵng');
    expect(within(panel).getByRole('button', { name: 'Peanut allergy' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(within(panel).getByRole('button', { name: 'Destination' }));
    expect(
      await within(panel).findByRole('heading', { name: 'Manual Catalog Museum' }),
    ).toBeVisible();
  });
});
