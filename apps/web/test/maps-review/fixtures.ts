import type { SelectedPlace } from '../../src/map/goong';

export const demoPlaces: SelectedPlace[] = [
  {
    id: 'demo-cafe',
    name: 'Demo Hanoi Cafe',
    address: 'Synthetic review fixture · Hanoi',
    category: 'cafe',
    lat: 21.0305,
    lng: 105.852,
    source: 'Goong',
  },
  {
    id: 'demo-park',
    name: 'Demo Hanoi Park',
    address: 'Synthetic review fixture · Hanoi',
    category: 'park',
    lat: 21.024,
    lng: 105.859,
    source: 'Goong',
  },
  {
    id: 'demo-hotel',
    name: 'Demo Hanoi Hotel',
    address: 'Synthetic review fixture · Hanoi',
    category: 'hotel',
    lat: 21.036,
    lng: 105.862,
    source: 'Goong',
  },
];

export const reviewStyle = {
  version: 8,
  sources: {
    'review-water': {
      type: 'geojson',
      data: {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [105.862, 21.02],
              [105.866, 21.02],
              [105.866, 21.04],
              [105.862, 21.04],
              [105.862, 21.02],
            ],
          ],
        },
      },
    },
    'review-roads': {
      type: 'geojson',
      data: {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'MultiLineString',
          coordinates: [
            [
              [105.84, 21.025],
              [105.87, 21.025],
            ],
            [
              [105.84, 21.035],
              [105.87, 21.035],
            ],
            [
              [105.85, 21.018],
              [105.85, 21.045],
            ],
            [
              [105.859, 21.018],
              [105.859, 21.045],
            ],
          ],
        },
      },
    },
  },
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': '#f4f2ec' } },
    { id: 'water', type: 'fill', source: 'review-water', paint: { 'fill-color': '#d8eae7' } },
    {
      id: 'roads',
      type: 'line',
      source: 'review-roads',
      paint: { 'line-color': '#fff', 'line-width': 6 },
    },
  ],
};
