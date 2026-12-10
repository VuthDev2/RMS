'use client';

import React, { createContext, useCallback, useContext, useEffect, ReactNode, useSyncExternalStore } from 'react';
import { Language, Translations, translations } from '@/lib/i18n/translations';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: Translations;
  isKhmer: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const STORAGE_KEY = 'bontob_language';
const LANGUAGE_CHANGE_EVENT = 'bontob-language-change';

function readStoredLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'kh' || saved === 'en') return saved;
  } catch {
    // localStorage can be blocked (private mode) — fall back to the default.
  }
  return 'kh';
}

function subscribeToLanguage(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(LANGUAGE_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(LANGUAGE_CHANGE_EVENT, onChange);
  };
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  // Server render and the hydration pass always use the default; the stored
  // choice is then read straight from localStorage. No mount effect, and no
  // server/client markup mismatch.
  const language = useSyncExternalStore<Language>(
    subscribeToLanguage,
    readStoredLanguage,
    () => 'kh'
  );

  // Keep the document language in sync so screen readers, spell-checkers and
  // the browser's font fallback match the copy actually being rendered.
  useEffect(() => {
    document.documentElement.lang = language === 'kh' ? 'km' : 'en';
  }, [language]);

  const setLanguage = useCallback((lang: Language) => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore
    }
    window.dispatchEvent(new Event(LANGUAGE_CHANGE_EVENT));
  }, []);

  const toggleLanguage = () => {
    const nextLang = language === 'kh' ? 'en' : 'kh';
    setLanguage(nextLang);
  };

  const t = translations[language] || translations.kh;

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        toggleLanguage,
        t,
        isKhmer: language === 'kh',
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    // Provide a safe default fallback if rendered outside provider
    return {
      language: 'kh' as Language,
      setLanguage: () => {},
      toggleLanguage: () => {},
      t: translations.kh,
      isKhmer: true,
    };
  }
  return context;
}
