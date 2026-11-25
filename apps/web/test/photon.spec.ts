import { describe, it, expect } from 'vitest';
import { photonPlaces } from '../src/map/photon';
describe('Photon results', () => {
  it('keeps Vietnam results and preserves longitude/latitude order without unsafe coordinates', () => {
    expect(
      photonPlaces({
        features: [
          {
            geometry: { type: 'Point', coordinates: [105.8, 21] },
            properties: {
              countrycode: 'VN',
              name: 'Cafe',
              osm_value: 'cafe',
              street: 'Hang Bac',
              city: 'Hanoi',
            },
          },
          {
            geometry: { type: 'Point', coordinates: [100, 20] },
            properties: { countrycode: 'TH', name: 'Other' },
          },
          {
            geometry: { type: 'Point', coordinates: [999, 21] },
            properties: { countrycode: 'VN', name: 'Bad' },
          },
        ],
      }),
    ).toEqual([
      { name: 'Cafe', address: 'Hang Bac, Hanoi', lng: 105.8, lat: 21, category: 'cafe' },
    ]);
  });
});
