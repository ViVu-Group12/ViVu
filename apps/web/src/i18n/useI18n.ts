import { createContext, useContext } from 'react';

export type Language = 'en' | 'vi';

export type I18nContextValue = {
  language: Language;
  setLanguage: (next: Language) => void;
  toggleLanguage: () => void;
  pick: <T = string>(en: T, vi: T) => T;
};

const defaultContext: I18nContextValue = {
  language: 'en',
  setLanguage: () => undefined,
  toggleLanguage: () => undefined,
  pick: <T = string>(en: T, _vi: T) => en,
};

export const I18nContext = createContext<I18nContextValue>(defaultContext);

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
