import { afterEach, expect, it, vi } from 'vitest';
import {
  assistantChatKey,
  readAssistantChat,
  saveAssistantChat,
} from '../src/discovery/chatStorage';
const key = assistantChatKey('traveler', 'trip')!;
const state = {
  turns: Array.from({ length: 45 }, (_, id) => ({ id, query: 'query' })),
  question: 'a'.repeat(550),
  allergenReview: false,
  filters: { excludedAllergens: ['milk'] },
};
afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

it('recovers from corrupt JSON and drops malformed turns and filters', () => {
  sessionStorage.setItem(key, '{');
  expect(readAssistantChat(key)).toBeNull();
  sessionStorage.setItem(
    key,
    JSON.stringify({
      turns: [null, { id: 'x' }, { id: 1, result: {} }, { id: 2, query: 'ok' }],
      filters: { excludedAllergens: 4 },
      latest: {},
    }),
  );
  const chat = readAssistantChat(key);
  expect(chat?.turns).toEqual([{ id: 2, query: 'ok' }]);
  expect(chat?.filters).toBeUndefined();
  expect(chat?.latest).toBeUndefined();
});
it('bounds turns and draft length while preserving filters', () => {
  saveAssistantChat(key, state);
  expect(readAssistantChat(key)).toMatchObject({
    ...state,
    turns: state.turns.slice(-40),
    question: 'a'.repeat(500),
  });
});
it('retries quota errors with the last 15 turns and tolerates disabled storage', () => {
  const write = vi.spyOn(sessionStorage, 'setItem').mockImplementationOnce(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  saveAssistantChat(key, state);
  expect(write).toHaveBeenCalledTimes(2);
  expect(readAssistantChat(key)?.turns).toEqual(state.turns.slice(-15));
  write.mockImplementation(() => {
    throw new Error('disabled');
  });
  expect(() => saveAssistantChat(key, state)).not.toThrow();
});
