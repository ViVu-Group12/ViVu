const vietnamese: Record<string, string> = {
  peanut: 'đậu phộng',
  almond: 'hạnh nhân',
  cashew: 'hạt điều',
  walnut: 'óc chó',
  'tree nut': 'hạt cây',
  shrimp: 'tôm',
  crab: 'cua',
  crustacean: 'giáp xác',
  mollusc: 'nhuyễn thể',
  fish: 'cá',
  egg: 'trứng',
  milk: 'sữa',
  soy: 'đậu nành',
  wheat: 'lúa mì',
  sesame: 'mè',
  seafood: 'hải sản',
  shellfish: 'động vật có vỏ',
  gluten: 'gluten',
};

export function allergenLabel(key: string, vi: boolean): string {
  return vi ? (vietnamese[key] ?? key) : key;
}
