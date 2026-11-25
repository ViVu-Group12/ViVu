export type SelectedPlace = {
  name: string;
  address: string;
  lat: number;
  lng: number;
  category: string;
};
export function photonPlaces(data: unknown): SelectedPlace[] {
  if (!data || typeof data !== 'object' || !('features' in data) || !Array.isArray(data.features))
    return [];
  return data.features.flatMap((feature: unknown) => {
    if (!feature || typeof feature !== 'object') return [];
    const f = feature as {
      geometry?: { type?: string; coordinates?: unknown[] };
      properties?: Record<string, unknown>;
    };
    const p = f.properties,
      c = f.geometry?.coordinates;
    if (
      !p ||
      String(p.countrycode).toUpperCase() !== 'VN' ||
      f.geometry?.type !== 'Point' ||
      !c ||
      typeof c[0] !== 'number' ||
      typeof c[1] !== 'number' ||
      !Number.isFinite(c[0]) ||
      !Number.isFinite(c[1]) ||
      Math.abs(c[0]) > 180 ||
      Math.abs(c[1]) > 90 ||
      typeof p.name !== 'string'
    )
      return [];
    const address = [p.housenumber, p.street, p.district, p.city, p.state].filter(
      (v): v is string => typeof v === 'string' && !!v,
    );
    return [
      {
        name: p.name,
        address: [...new Set(address)].join(', '),
        lng: c[0],
        lat: c[1],
        category: typeof p.osm_value === 'string' ? p.osm_value : 'place',
      },
    ];
  });
}
