import { describe, expect, it, jest } from '@jest/globals';
import { DiscoveryService } from '../src/discovery/discovery.service.js';
import { DiscoveryProviders } from '../src/discovery/providers.js';
import type { Interpretation } from '../src/discovery/types.js';
import { parseInterpretation, parseRequest } from '../src/discovery/validation.js';

const food = { region: 'Hải Phòng', cuisineRegion: 'Hải Phòng', kind: 'FOOD' } as const;

function setup(interpretation: Interpretation) {
  const providers = new DiscoveryProviders();
  const interpret = jest.spyOn(providers, 'interpret').mockResolvedValue(interpretation);
  jest.spyOn(providers, 'places').mockResolvedValue([]);
  return { providers, interpret, service: new DiscoveryService(providers) };
}

describe('US019 discovery', () => {
  it('keeps explicit allergy exclusions and labels unknown evidence (AC01, AC02)', async () => {
    const { service } = setup({ intent: 'discover', filters: food });
    const reply = await service.search({
      mode: 'natural',
      query: 'Tìm đặc sản Hải Phòng. Tôi dị ứng tôm.',
    });
    expect(reply.interpretedFilters.excludedAllergens).toEqual(['shrimp']);
    expect(reply.status).toBe('unverified');
    expect(reply.items.map(({ name }) => name)).not.toContain('Bánh đa cua');
    expect(reply.items).toHaveLength(2);
    expect(
      reply.items.every(
        (item) =>
          item.match === 'UNVERIFIED' &&
          item.ingredientKnowledge === 'UNKNOWN' &&
          item.crossContactKnowledge === 'UNKNOWN',
      ),
    ).toBe(true);
  });

  it('retains confirmed allergens when a follow-up supplies the missing region (AC03, AC08)', async () => {
    const { service, interpret } = setup({
      intent: 'discover',
      filters: { cuisineRegion: 'Hải Phòng', kind: 'FOOD' },
      clarification: 'region',
    });
    const first = await service.search({
      mode: 'natural',
      query: 'Tìm đặc sản Hải Phòng. Tôi dị ứng tôm.',
    });
    expect(first.status).toBe('clarification');
    expect(first.items).toHaveLength(0);
    expect(first.blocks.map((block) => block.type)).toEqual(['sources', 'question']);
    interpret.mockResolvedValue({ intent: 'discover', filters: { region: 'Hải Phòng' } });
    const next = await service.search({
      mode: 'natural',
      query: 'Ở Hải Phòng',
      previousQuery: 'Tìm đặc sản Hải Phòng. Tôi dị ứng tôm.',
      confirmedFilters: first.interpretedFilters,
    });
    expect(next.interpretedFilters).toMatchObject({
      cuisineRegion: 'Hải Phòng',
      excludedAllergens: ['shrimp'],
    });
    expect(next.items.every(({ match }) => match === 'UNVERIFIED')).toBe(true);
  });

  it('asks for an unresolved allergen before returning candidates (AC03)', async () => {
    const { service } = setup({ intent: 'discover', filters: food, clarification: 'allergen' });
    const reply = await service.search({
      mode: 'natural',
      query: 'Tôi bị dị ứng, tìm đặc sản Hải Phòng.',
    });
    expect(reply.blocks).toEqual([
      expect.objectContaining({ type: 'question', field: 'allergen' }),
    ]);
    expect(reply.items).toEqual([]);
  });

  it('does not invent matches for a requested dish in an uncovered area (AC04)', async () => {
    const { service } = setup({ intent: 'discover', filters: { ...food, region: 'Hà Nội' } });
    const reply = await service.search({ mode: 'natural', query: 'Đặc sản Hải Phòng ở Hà Nội' });
    expect(reply.status).toBe('no_matches');
    expect(reply.items).toHaveLength(0);
  });

  it('rejects model IDs, planning instructions, unknown filter types and nonpositive budgets (AC05)', () => {
    expect(() =>
      parseInterpretation({ intent: 'discover', filters: {}, recordIds: ['fake'] }),
    ).toThrow();
    expect(() =>
      parseInterpretation({ intent: 'discover', filters: { placeTypes: ['made_up'] } }),
    ).toThrow();
    expect(() =>
      parseInterpretation({ intent: 'discover', filters: {}, tool: 'save_trip' }),
    ).toThrow();
    expect(() => parseRequest({ mode: 'manual', confirmedFilters: { priceLimit: -10 } })).toThrow();
  });

  it('returns manual filters during an outage and searches without a model call (AC06)', async () => {
    const { service, interpret } = setup({ intent: 'discover', filters: {} });
    interpret.mockRejectedValue(new Error('unavailable'));
    const reply = await service.search({
      mode: 'natural',
      query: 'Find a museum',
      anchor: 'Đà Nẵng',
      confirmedFilters: { placeTypes: ['museum'] },
    });
    expect(reply.status).toBe('unavailable');
    expect(reply.interpretedFilters).toMatchObject({ region: 'Đà Nẵng', placeTypes: ['museum'] });
    const manual = await service.search({
      mode: 'manual',
      confirmedFilters: reply.interpretedFilters,
    });
    expect(manual.items.map((item) => item.id)).toEqual(['place-cham-museum']);
    expect(interpret).toHaveBeenCalledTimes(1);
  });

  it('uses interests to group supported candidates and retains explicit type limits (AC07)', async () => {
    const { service } = setup({
      intent: 'discover',
      filters: { interests: ['CULTURE', 'SCENERY'] },
    });
    const reply = await service.search({
      mode: 'natural',
      query: 'Văn hóa và chụp ảnh',
      anchor: 'Đà Nẵng',
    });
    expect(reply.requiresClarification).toBe(false);
    expect(reply.blocks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'places',
          interest: 'CULTURE',
          ids: expect.arrayContaining(['place-cham-museum']),
        }),
        expect.objectContaining({
          type: 'places',
          interest: 'SCENERY',
          ids: expect.arrayContaining(['place-my-khe']),
        }),
      ]),
    );
    expect(reply.items.find((item) => item.id === 'place-cham-museum')?.mapsUrl).toMatch(
      /^https:\/\/www\.google\.com\/maps\/search/,
    );
    const exact = await service.search({
      mode: 'manual',
      anchor: 'Đà Nẵng',
      confirmedFilters: { placeTypes: ['cafe'] },
    });
    expect(exact.items).toEqual([]);
  });

  it('can do knowledge only and keep source links (AC08)', async () => {
    const { service, providers } = setup({
      intent: 'knowledge',
      topic: 'What is Cham sculpture?',
      filters: {},
    });
    jest.spyOn(providers, 'knowledge').mockResolvedValue([
      {
        sourceId: 'museum',
        url: 'https://example.com/info',
        title: 'Museum',
        excerpt: 'Information about the museum.',
      },
    ]);
    const places = jest.spyOn(providers, 'places');
    const reply = await service.search({ mode: 'natural', query: 'What is Cham sculpture?' });
    expect(reply.status).toBe('information');
    expect(reply.blocks[0]).toMatchObject({
      type: 'sources',
      items: [expect.objectContaining({ sourceId: 'museum' })],
    });
    expect(places).not.toHaveBeenCalled();
  });

  it('honors tool order and conditionally searches public knowledge after zero eligible candidates (AC08)', async () => {
    const previous = process.env.VIVU_DISCOVERY_GOOGLE_PLACES_KEY;
    process.env.VIVU_DISCOVERY_GOOGLE_PLACES_KEY = 'mock-key';
    try {
      const { service, providers, interpret } = setup({
        intent: 'discover',
        filters: { region: 'Huế', cuisineRegion: 'Huế', interests: ['FOOD'] },
        firstTool: 'knowledge',
        topic: 'Đặc sản Huế',
        lookupWhen: 'always',
      });
      const calls: string[] = [];
      jest.spyOn(providers, 'knowledge').mockImplementation(async () => {
        calls.push('web');
        return [
          {
            url: 'https://example.com/guide',
            sourceId: 'guide',
            title: 'Guide',
            excerpt: 'Bún bò Huế',
          },
        ];
      });
      jest.spyOn(providers, 'expandTerms').mockImplementation(async () => {
        calls.push('expand');
        return ['Bún bò'];
      });
      jest.spyOn(providers, 'places').mockImplementation(async () => {
        calls.push('places');
        return [];
      });

      await service.search({ mode: 'natural', query: 'Tìm đặc sản Huế' });
      expect(calls).toEqual(['web', 'expand', 'places']);

      calls.length = 0;
      interpret.mockResolvedValue({
        intent: 'discover',
        filters: { region: 'Huế', terms: ['Bún bò'] },
        firstTool: 'places',
        topic: 'Bún bò Huế',
        lookupWhen: 'if_empty',
      });
      await service.search({ mode: 'natural', query: 'Tìm bún bò ở Huế' });
      expect(calls).toEqual(['places', 'web']);
    } finally {
      if (previous === undefined) delete process.env.VIVU_DISCOVERY_GOOGLE_PLACES_KEY;
      else process.env.VIVU_DISCOVERY_GOOGLE_PLACES_KEY = previous;
    }
  });
});

describe('OpenAI adapter', () => {
  it('uses server bearer authentication and a strict tool-routing schema', async () => {
    const previous = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = 'mock-key';
    const spy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'completed',
          output: [
            {
              type: 'message',
              content: [
                {
                  type: 'output_text',
                  text: JSON.stringify({ intent: 'discover', filters: food }),
                },
              ],
            },
          ],
        }),
      ),
    );
    try {
      const input = { mode: 'natural', query: 'Đặc sản Hải Phòng' } as const;
      expect(await new DiscoveryProviders().interpret(input)).toMatchObject({
        intent: 'discover',
        filters: food,
      });
      expect(spy).toHaveBeenCalledTimes(1);
      const [url, init] = spy.mock.calls[0];
      expect(url).toBe('https://api.openai.com/v1/responses');
      expect(init?.headers).toMatchObject({ Authorization: 'Bearer mock-key' });
      expect(JSON.parse(String(init?.body))).toMatchObject({
        store: false,
        text: {
          format: {
            type: 'json_schema',
            strict: true,
            schema: {
              properties: {
                firstTool: { enum: ['knowledge', 'places', null] },
                lookupWhen: { enum: ['always', 'if_empty', null] },
              },
            },
          },
        },
        input: JSON.stringify(input),
      });
    } finally {
      spy.mockRestore();
      if (previous === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = previous;
    }
  });
});
