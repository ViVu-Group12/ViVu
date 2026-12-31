import type { SearchResult } from './types.js';

const names: Record<string, string> = {
  milk: 'sữa',
  egg: 'trứng',
  peanut: 'đậu phộng',
  shellfish: 'động vật có vỏ',
  seafood: 'hải sản',
  shrimp: 'tôm',
  crab: 'cua',
  soy: 'đậu nành',
  fish: 'cá',
  wheat: 'lúa mì',
  sesame: 'mè',
};

export function allergyQuestion(exclusions: string[], vi: boolean) {
  const list = exclusions
    .map((value) => (vi && Object.hasOwn(names, value) ? names[value] : value))
    .join(', ');
  return vi
    ? `Bạn có muốn tiếp tục loại trừ ${list} trong lần tìm kiếm này không? Hãy trả lời “có” hoặc “không”.`
    : `Should I keep excluding ${list} for this search? Reply “yes” or “no”.`;
}

// Distinguish this yes/no question from a request to name an unknown allergen.
export function asksToKeepAllergens(reply?: SearchResult) {
  const exclusions = reply?.interpretedFilters.excludedAllergens;
  return (
    !!exclusions?.length &&
    reply?.status === 'clarification' &&
    [true, false].some((vi) => reply.clarificationQuestion === allergyQuestion(exclusions, vi))
  );
}
