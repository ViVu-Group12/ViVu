import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';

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

  it('hands a result from manual filters to the map and unsaved Trip form (AC06, AC09)', async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url.endsWith('/trips')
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
    render(<App />);

    fireEvent.change(screen.getByLabelText('Search area'), { target: { value: 'Đà Nẵng' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search with these filters' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Select on map' }));
    const map = screen.getByRole('complementary', { name: 'Map selection' });
    expect(within(map).getByRole('link', { name: 'Open on Google Maps' })).toHaveAttribute(
      'href',
      museum.mapsUrl,
    );
    fireEvent.click(within(map).getByRole('button', { name: 'Use area in Trip form' }));
    expect(screen.getByLabelText('Destination')).toHaveValue('Đà Nẵng');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
