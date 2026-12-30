import { createRequire } from 'node:module';
import { describe, expect, it } from '@jest/globals';
const { reconcile, normalize, publish, collect } = createRequire(import.meta.url)(
  '../scripts/collect-pois.cjs',
);
const base = {
  name: 'Bún Hà Nội',
  address: '42 P. Hàng Bạc, Hoàn Kiếm, Hà Nội',
  menu: [{ category: 'Lunch', name: 'Bún', price_reference: '~40.000đ' }],
};
const row = normalize(base, 'https://example.com/menu', 1, '2026-12-30');
const point = {
  id: 'goong/42',
  name: 'Bún Hà Nội',
  address: '42 Phố Hàng Bạc, Hà Nội',
  lat: 21.03,
  lng: 105.85,
  category: 'restaurant',
};

describe('Trusted POI reconciliation', () => {
  it('keeps failed lookups private and preserves prices for other categories', async () => {
    const hotel = normalize(
      { ...base, kind: 'HOTEL', priceLabel: '900,000 VND per night', menu: [] },
      'https://example.com/hotel',
      1,
      '2026-12-30',
    );
    const attraction = normalize(
      { ...base, kind: 'DESTINATION', priceLabel: '50,000 VND per ticket', menu: [] },
      'https://example.com/ticket',
      2,
      '2026-12-30',
    );
    const result = await collect([hotel, attraction], {
      search: async () => {
        throw Error('Offline');
      },
    });
    expect(result[hotel.key].reason).toBe('Lookup failed');
    expect(publish([hotel, attraction], result)).toHaveLength(0);
    expect(hotel.priceLabel).toBe('900,000 VND per night');
    expect(attraction.priceLabel).toBe('50,000 VND per ticket');
  });
  it('retains original menu labels and matches verified name, street and city', () => {
    expect(row.menu[0].price).toBe('~40.000đ');
    expect(reconcile(row, [point], point)).toMatchObject({ status: 'linked', id: point.id });
  });
  it('keeps weak, ambiguous and failed matches private', () => {
    for (const candidate of [
      { ...point, name: 'Other' },
      { ...point, address: '43 Hàng Bạc, Hà Nội' },
      { ...point, address: '42 Hàng Bạc, Huế' },
      { ...point, lat: 0 },
      { ...point, id: 'different' },
    ]) {
      expect(reconcile(row, [point], candidate).status).toBe('review');
    }
    expect(reconcile(row, [point, { ...point, id: 'other' }], point).status).toBe('review');
    expect(reconcile(row, [], null).status).toBe('review');
  });
  it('withholds conflicting aliases instead of merging separate branches', () => {
    const first = {
      ...reconcile(row, [point], point),
      aliases: [{ id: 'other', evidence: 'Checked' }],
    };
    const second = { ...first, id: 'other', aliases: [] };
    expect(publish([row, { ...row, key: 'second' }], { [row.key]: first, second })).toHaveLength(0);
  });
  it('rejects conflicting IDs and publishes independent verified coordinates only with evidence', () => {
    const linked = reconcile(row, [point], point);
    expect(
      publish([row, { ...row, key: 'second' }], { [row.key]: linked, second: linked }),
    ).toHaveLength(0);
    const decision = { status: 'independent', lat: 21, lng: 105 };
    expect(publish([row], { [row.key]: decision })).toHaveLength(0);
    expect(publish([row], { [row.key]: { ...decision, evidence: 'Verified on site' } })[0].id).toBe(
      'vivu:' + row.key,
    );
  });
});
