import type { Filters, SearchResult } from '../../../api/src/discovery/types';

export type ChatTurn = {
  id: number;
  query?: string;
  // Keep the user's visible confirmation separate from the resumed request.
  restartQuery?: string;
  released?: string[];
  result?: SearchResult;
  error?: string;
};

export type PersistedAssistantChat = {
  turns: ChatTurn[];
  latest?: SearchResult;
  question: string;
  allergenReview: boolean;
  filters?: Filters;
};

const PREFIX = 'vivu.trip-assistant:';
export const MAX_CHAT_TURNS = 40;

export function assistantChatKey(userId?: string, scope = 'explore'): string | undefined {
  if (!userId) return undefined;
  return `${PREFIX}${userId}:${scope || 'explore'}`;
}

function validFilters(value: unknown): value is Filters {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const f = value as Filters;
  return (
    [f.kind, f.region, f.cuisineRegion].every(
      (field) => field === undefined || typeof field === 'string',
    ) &&
    (f.priceLimit === undefined || Number.isSafeInteger(f.priceLimit)) &&
    [f.excludedAllergens, f.interests, f.placeTypes, f.preferences, f.requirements, f.terms].every(
      (list) =>
        list === undefined ||
        (Array.isArray(list) && list.every((item) => typeof item === 'string')),
    )
  );
}

function validResult(value: unknown): value is SearchResult {
  if (!value || typeof value !== 'object') return false;
  const r = value as SearchResult;
  return (
    validFilters(r.interpretedFilters) &&
    Array.isArray(r.items) &&
    r.items.every(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.region === 'string' &&
        ['FOOD', 'DESTINATION', 'RESTAURANT', 'HOTEL'].includes(item.kind) &&
        Array.isArray(item.unknown) &&
        Array.isArray(item.evidence) &&
        item.evidence.every((source) => source && typeof source.title === 'string'),
    ) &&
    Array.isArray(r.warnings) &&
    r.warnings.every((warning) => typeof warning === 'string') &&
    Array.isArray(r.blocks) &&
    r.blocks.every(
      (block) =>
        block &&
        (block.type === 'places'
          ? Array.isArray(block.ids)
          : block.type === 'sources'
            ? Array.isArray(block.items) &&
              block.items.every(
                (source) =>
                  source && typeof source.excerpt === 'string' && typeof source.title === 'string',
              )
            : typeof block.text === 'string'),
    )
  );
}

function isValidTurn(value: unknown): value is ChatTurn {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.id !== 'number' || !Number.isFinite(candidate.id)) return false;
  if (candidate.query !== undefined && typeof candidate.query !== 'string') return false;
  if (candidate.restartQuery !== undefined && typeof candidate.restartQuery !== 'string')
    return false;
  if (
    candidate.released !== undefined &&
    (!Array.isArray(candidate.released) ||
      !candidate.released.every((value) => typeof value === 'string'))
  )
    return false;
  if (candidate.error !== undefined && typeof candidate.error !== 'string') return false;
  if (candidate.result !== undefined && !validResult(candidate.result)) return false;
  return true;
}

export function readAssistantChat(storageKey?: string): PersistedAssistantChat | null {
  if (!storageKey) return null;
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.turns)) return null;
    const turns = parsed.turns.filter(isValidTurn).slice(-MAX_CHAT_TURNS);
    const question = typeof parsed.question === 'string' ? parsed.question.slice(0, 500) : '';
    const allergenReview = parsed.allergenReview === true;
    const latest = validResult(parsed.latest) ? parsed.latest : undefined;
    const filters = validFilters(parsed.filters) ? parsed.filters : latest?.interpretedFilters;
    return { turns, latest, question, allergenReview, filters };
  } catch {
    return null;
  }
}

export function saveAssistantChat(storageKey: string | undefined, state: PersistedAssistantChat) {
  if (!storageKey) return;
  const trimmed: PersistedAssistantChat = {
    ...state,
    turns: state.turns.slice(-MAX_CHAT_TURNS),
    question: state.question.slice(0, 500),
  };
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(trimmed));
  } catch {
    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({ ...trimmed, turns: trimmed.turns.slice(-15) }),
      );
    } catch {
      /* Storage may be unavailable or full. */
    }
  }
}

export function clearAssistantChat(storageKey?: string) {
  if (!storageKey) return;
  try {
    sessionStorage.removeItem(storageKey);
  } catch {
    /* Storage may be unavailable. */
  }
}

export function clearUserAssistantChats(userId?: string) {
  if (!userId) return;
  const userPrefix = `${PREFIX}${userId}:`;
  try {
    const keys: string[] = [];
    for (let index = 0; index < sessionStorage.length; index++) {
      const key = sessionStorage.key(index);
      if (key?.startsWith(userPrefix)) keys.push(key);
    }
    for (const key of keys) sessionStorage.removeItem(key);
  } catch {
    /* Storage may be unavailable. */
  }
}
