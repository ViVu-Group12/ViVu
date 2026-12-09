import { useCallback, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { I18nContext } from './useI18n';
import type { I18nContextValue, Language } from './useI18n';

const STORAGE_KEY = 'vivu.language';

function readStoredLanguage(): Language {
  try {
    const stored = globalThis.localStorage?.getItem(STORAGE_KEY);
    return stored === 'vi' ? 'vi' : 'en';
  } catch {
    return 'en';
  }
}

function writeStoredLanguage(language: Language): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, language);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function I18nProvider({
  children,
  initialLanguage,
}: {
  children: ReactNode;
  initialLanguage?: Language;
}) {
  const [language, setLanguageState] = useState<Language>(
    () => initialLanguage ?? readStoredLanguage(),
  );

  const setLanguage = useCallback(
    (next: Language) => {
      setLanguageState(next);
      if (!initialLanguage) {
        writeStoredLanguage(next);
      }
    },
    [initialLanguage],
  );

  const toggleLanguage = useCallback(() => {
    setLanguage(language === 'en' ? 'vi' : 'en');
  }, [language, setLanguage]);

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      setLanguage,
      toggleLanguage,
      pick: <T = string,>(en: T, vi: T) => (language === 'vi' ? vi : en),
    }),
    [language, setLanguage, toggleLanguage],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
