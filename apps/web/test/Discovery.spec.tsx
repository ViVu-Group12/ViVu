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

  function setupChat() {
    const requests = vi.fn(async (_url: string, _options: RequestInit) =>
      Response.json({
        status: 'no_matches',
        interpretedFilters: { excludedAllergens: ['shrimp'] },
        items: [],
        blocks: [],
        warnings: [],
        requiresClarification: false,
      }),
    );
    vi.stubGlobal('fetch', requests);
    const onAiResult = vi.fn();
    const revision = { current: 0 };
    render(
      <Discovery
        anchor=""
        sharedFilters={{ excludedAllergens: ['shrimp'] }}
        stateRevisionRef={revision}
        onBumpRevision={() => ++revision.current}
        onAiResult={onAiResult}
      />,
    );
    return { requests, onAiResult };
  }
  it('sends manual exclusions on the first question and keeps them when clearing chat history', async () => {
    const { requests, onAiResult } = setupChat();
    submitQuestion('Tìm đặc sản Hải Phòng');
    await waitFor(() => expect(onAiResult).toHaveBeenCalledTimes(1));
    expect(screen.getByText(/động vật có vỏ/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'New chat' }));
    expect(screen.queryByText('Tìm đặc sản Hải Phòng')).toBeNull();
    submitQuestion('More options');
    await waitFor(() => expect(requests).toHaveBeenCalledTimes(2));
    for (const [, init] of requests.mock.calls) {
      expect(JSON.parse(String(init.body))).toEqual({
        mode: 'natural',
        query: expect.any(String),
        confirmedFilters: { excludedAllergens: ['shrimp'] },
      });
    }
  });
  it('keeps the allergy question visible on a 503 and sends the clarification with context', async () => {
    const { requests, onAiResult } = setupChat();
    requests.mockResolvedValueOnce(
      Response.json(
        {
          status: 'unavailable',
          interpretedFilters: { excludedAllergens: ['shrimp'] },
          items: [],
          requiresClarification: true,
          warnings: [],
          blocks: [{ type: 'question', field: 'allergen', text: 'Which allergen is missing?' }],
        },
        { status: 503 },
      ),
    );
    submitQuestion('I have another allergy');
    await screen.findByText('Which allergen is missing?');
    expect(onAiResult).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'unavailable' }),
      'Which allergen is missing?',
    );
    fireEvent.change(screen.getByLabelText('Reply to continue'), { target: { value: 'milk' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
    await waitFor(() => expect(requests).toHaveBeenCalledTimes(2));
    expect(JSON.parse(String(requests.mock.calls[1][1].body))).toMatchObject({
      query: 'milk',
      previousQuery: 'I have another allergy',
      confirmedFilters: { excludedAllergens: ['shrimp'] },
    });
  });

  it('hands a shared result to the map and unsaved Trip form (AC06, AC09)', async () => {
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
        : url.endsWith('/trips') || url.endsWith('/regions')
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

    await screen.findByRole('complementary', { name: 'Trip Assistant' });
    submitQuestion('Find museums in Da Nang');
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
