const { createHash } = require('node:crypto');

// Keep Vietnamese diacritics. A folded "ca" would conflate cá (fish) with cà (coffee,
// tomato), and "me" would conflate mè (sesame) with me (tamarind).
const direct = {
  peanut: 'đậu phộng|lạc|peanuts?|groundnuts?',
  almond: 'hạnh nhân|almonds?',
  cashew: 'hạt điều|cashews?',
  walnut: 'óc chó|walnuts?',
  'tree nut': 'hạt dẻ cười|hạt phỉ|mắc ca|pistachios?|hazelnuts?|macadamias?|pecans?|tree nuts?',
  shrimp: 'mắm tôm|tôm|tép|shrimps?|prawns?',
  crab: 'trứng cua|cua|ghẹ|crabs?',
  crustacean: 'giáp xác|crustaceans?|lobsters?|crayfish',
  mollusc:
    'mực|ngao|nghêu|sò|hến|hàu|ốc|bạch tuộc|squid|octopus|mussels?|oysters?|clams?|scallops?|snails?|mollus[ck]s?',
  fish: 'trứng cá|nước mắm|cá|lươn|fish|salmon|tuna|anchovies|anchovy|cod|eel|fish roe',
  egg: 'trứng|eggs?|egg yolks?',
  milk: 'bơ lạt|bơ sữa|bơ động vật|bơ mặn|sữa bò|sữa đặc|sữa tươi|sữa chua|phô mai|phomai|pho mai|phô mát|cheese|butter|milk|yogurt|yoghurt|whey|casein',
  soy: 'đậu nành|đậu tương|đậu phụ|đậu hũ|tàu hũ|xì dầu|nước tương|tofu|soya?|soybeans?',
  wheat: 'bột m[ìỳ]|lúa m[ìỳ]|wheat',
  sesame: 'mè|vừng|sesame',
};
// Match entire phrases before individual tokens. A recipe guess can only trigger review.
const ambiguous = {
  milk: 'bơ|sữa|kem|cream|dairy',
  egg: 'mayonnaise|mayo|mayonaise',
  wheat: 'bánh m[ìỳ]|m[ìỳ]|pasta|ramen|soba|bread|flour|noodles?',
  soy: 'miso|đậu|tamari',
  fish: 'mắm|surimi',
  shrimp: 'tôm hình|phồng tôm',
  peanut: 'lac|dau phong',
  'tree nut': 'nuts?|hạt hỗn hợp',
  seafood: 'hải sản|seafood',
  shellfish: 'shellfish',
};
const allowed = new Set([...Object.keys(direct), ...Object.keys(ambiguous)]);
const phrases = [
  [
    'ignore',
    'quả bơ|trái bơ|sinh tố bơ|bơ thực vật|sữa dừa|sữa yến mạch|sữa gạo|coconut milk|oat milk|rice milk|ốc quế|vỏ sò|vỏ ốc|cá nhân|lạc tiên|mực in',
  ],
  ['soy', 'sữa đậu nành|soy milk|soya milk'],
  ['almond', 'sữa hạnh nhân|almond milk'],
  ['cashew', 'sữa hạt điều|cashew milk'],
  ['peanut', 'bơ đậu phộng|bơ lạc|peanut butter'],
  ['sesame', 'bơ mè|sesame butter'],
  ['shrimp', 'tôm hình|phồng tôm', true],
  ...Object.entries(direct),
  ...Object.entries(ambiguous).map(([key, pattern]) => [key, pattern, true]),
];
const pattern = new RegExp(
  '(?<![\\p{L}\\p{N}])(?:' +
    phrases.map(([, p]) => '(' + p + ')').join('|') +
    ')(?![\\p{L}\\p{N}])',
  'giu',
);
function signals(text) {
  const found = [];
  for (const m of text.matchAll(pattern)) {
    const [allergen, , uncertain] = phrases[m.slice(1).findIndex((v) => v !== undefined)];
    if (allergen === 'ignore') continue;
    const before = text
      .slice(0, m.index)
      .split(/[.;\n]/)
      .at(-1);
    const after = text.slice(m.index + m[0].length);
    const qualified =
      /(?:không|có thể|tùy chọn|chay|without|free of|may contain|optional|vegan|\bno\b|plant.based|imitation|giả)/iu.test(
        before,
      ) || /^\s*[- ]?(?:free|chay|giả|thực vật)/iu.test(after);
    found.push({
      allergen,
      excerpt: m[0],
      confidence: uncertain || qualified ? 'REVIEW' : 'DIRECT',
    });
  }
  return found;
}
function hash(parts) {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 32);
}
function dishKey(row, i) {
  const item = row.menu[i];
  return hash([row.key, row.sourceUrl, item.category, item.name, item.description]);
}
function validateSuggestions(row, suggestions) {
  if (!Array.isArray(suggestions)) return [];
  return suggestions.flatMap((hit) => {
    if (
      !hit ||
      !Number.isInteger(hit.dishIndex) ||
      !['name', 'description'].includes(hit.field) ||
      !allowed.has(hit.allergen) ||
      typeof hit.excerpt !== 'string' ||
      !hit.excerpt.trim() ||
      hit.excerpt.length > 100 ||
      !row.menu[hit.dishIndex]?.[hit.field]?.includes(hit.excerpt)
    )
      return [];
    const { dishIndex, field, excerpt, allergen } = hit;
    return [{ dishIndex, field, excerpt, allergen, dishKey: dishKey(row, dishIndex) }];
  });
}
function analyze(row, decisions = {}, suggestions = []) {
  const evidence = [],
    review = [],
    seen = new Set();
  const valid = validateSuggestions(
    row,
    (Array.isArray(suggestions) ? suggestions : []).filter(
      (hit) =>
        Number.isInteger(hit?.dishIndex) &&
        row.menu[hit.dishIndex] &&
        hit.dishKey === dishKey(row, hit.dishIndex),
    ),
  );
  for (const [dishIndex, item] of row.menu.entries()) {
    const dish = item.name;
    function add(field, allergen, excerpt, confidence, origin) {
      const id = hash([dishKey(row, dishIndex), field, allergen, excerpt]);
      if (seen.has(id)) return;
      seen.add(id);
      if (confidence === 'REVIEW') {
        if (decisions[id] === 'reject') return;
        if (decisions[id] === 'accept') confidence = 'REVIEWED';
        else
          review.push({
            id,
            restaurant: row.name,
            key: row.key,
            dishIndex,
            dish,
            description: item.description,
            field,
            allergen,
            excerpt,
            origin,
            sourceUrl: row.sourceUrl,
            sourceRow: row.sourceRow,
            checkedAt: row.checkedAt,
          });
      }
      // A model can propose a review, never a customer-facing warning on its own.
      if (origin === 'model' && confidence === 'REVIEW') return;
      evidence.push({ dishIndex, dish, field, allergen, excerpt, confidence });
    }
    for (const field of ['name', 'description']) {
      for (const hit of signals(item[field] || ''))
        add(field, hit.allergen, hit.excerpt, hit.confidence, 'dictionary');
    }
    for (const hit of valid)
      if (hit.dishIndex === dishIndex) add(hit.field, hit.allergen, hit.excerpt, 'REVIEW', 'model');
  }
  const labels = (uncertain) =>
    [
      ...new Set(
        evidence.filter((e) => (e.confidence === 'REVIEW') === uncertain).map((e) => e.allergen),
      ),
    ].sort();
  const knownAllergens = labels(false);
  const profile = {
    knownAllergens,
    possibleAllergens: labels(true).filter((a) => !knownAllergens.includes(a)),
    ingredientKnowledge: knownAllergens.length ? 'PARTIAL' : 'UNKNOWN',
    crossContactKnowledge: 'UNKNOWN',
    evidence,
  };
  return { profile, review };
}
module.exports = { analyze, validateSuggestions, allowed };
