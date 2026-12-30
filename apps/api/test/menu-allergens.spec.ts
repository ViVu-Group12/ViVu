import { createRequire } from 'node:module';
import { describe, expect, it } from '@jest/globals';

const { analyze, validateSuggestions } = createRequire(import.meta.url)(
  '../scripts/menu-allergens.cjs',
);
const menu = (name: string, description = '') => ({
  key: 'a',
  sourceUrl: 'https://example.com',
  menu: [{ name, description }],
});
describe('Menu evidence', () => {
  it.each([
    ['Bánh madeleine tạo hình như chiếc vỏ sò', []],
    ['Salad cá hồi tôm & quả bơ', ['fish', 'shrimp']],
    ['Trứng cá hồi', ['fish']],
    ['Trứng cua', ['crab']],
    ['cà phê sữa bò', ['milk']],
    ['Sữa đậu nành', ['soy']],
    ['Trứng cuộn phô mai', ['egg', 'milk']],
    ['Sữa hạnh nhân', ['almond']],
    ['Bún đậu phụ, mắm tôm', ['shrimp', 'soy']],
    ['Peanuts, sesame, wheat flour, squid', ['mollusc', 'peanut', 'sesame', 'wheat']],
    ['Cà chua, me, táo, quả bơ', []],
    ['Không có sữa, peanut-free', []],
  ])('reads %s without widening claims', (name, allergens) => {
    const { profile } = analyze(menu(String(name)));
    expect(profile.knownAllergens).toEqual(allergens);
    expect(profile.crossContactKnowledge).toBe('UNKNOWN');
  });
  it('records supporting text from descriptions and never upgrades missing evidence', () => {
    const { profile } = analyze(menu('Brownie', 'Bột hạnh nhân, bơ lạt và trứng'));
    expect(profile.knownAllergens).toEqual(['almond', 'egg', 'milk']);
    expect(profile.evidence).toContainEqual(
      expect.objectContaining({ excerpt: 'bơ lạt', field: 'description', confidence: 'DIRECT' }),
    );
    expect(analyze(menu('Set 1')).profile.ingredientKnowledge).toBe('UNKNOWN');
  });
  it('binds human decisions to source text and keeps unresolved evidence separate', () => {
    const row = menu('Bánh bơ');
    const { review, profile } = analyze(row);
    expect(profile.knownAllergens).toEqual([]);
    expect(profile.possibleAllergens).toEqual(['milk']);
    const accepted = { [review[0].id]: 'accept' };
    expect(analyze(row, accepted).profile.knownAllergens).toEqual(['milk']);
    expect(analyze(menu('Bánh bơ', 'changed recipe'), accepted).profile.knownAllergens).toEqual([]);
    expect(analyze(row, { [review[0].id]: 'reject' }).profile.evidence).toEqual([]);
  });
  it('rejects invented model evidence and treats anchored suggestions as uncertain', () => {
    const row = menu('Sốt đặc biệt');
    const hit = { dishIndex: 0, field: 'name', allergen: 'milk', excerpt: 'Sốt' };
    const suggestions = validateSuggestions(row, [
      hit,
      { ...hit, excerpt: 'invented' },
      { ...hit, dishIndex: 9 },
      { ...hit, allergen: 'safe' },
    ]);
    expect(suggestions).toHaveLength(1);
    expect(analyze(row, {}, suggestions).review).toHaveLength(1);
    expect(analyze(row, {}, suggestions).profile.evidence).toEqual([]);
    expect(analyze(menu('Sốt khác'), {}, suggestions).profile.evidence).toEqual([]);
  });
});
