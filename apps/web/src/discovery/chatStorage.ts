import type { Filters, SearchResult } from '../../../api/src/discovery/types';

export type ChatTurn = {
  id: number;
  query?: string;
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

function isValidTurn(value: unknown): value is ChatTurn {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.id !== 'number' || !Number.isFinite(candidate.id)) return false;
  if (candidate.query !== undefined && typeof candidate.query !== 'string') return false;
  if (candidate.error !== undefined && typeof candidate.error !== 'string') return false;
  if (candidate.result !== undefined && (typeof candidate.result !== 'object' || !candidate.result))
    return false;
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
    const latest =
      parsed.latest && typeof parsed.latest === 'object'
        ? (parsed.latest as SearchResult)
        : undefined;
    const filters =
      parsed.filters && typeof parsed.filters === 'object'
        ? (parsed.filters as Filters)
        : undefined;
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
