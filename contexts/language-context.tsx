'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Language, Translations, translations } from '@/lib/i18n/translations';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: Translations;
  isKhmer: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const STORAGE_KEY = 'dormify_language';

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>('kh');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as Language | null;
      if (saved && (saved === 'kh' || saved === 'en')) {
        setLanguageState(saved);
      }
    } catch (_) {
      // Ignore localStorage errors
    }
  }, []);

  // Keep the document language in sync so screen readers, spell-checkers and
  // the browser's font fallback match the copy actually being rendered.
  useEffect(() => {
    document.documentElement.lang = language === 'kh' ? 'km' : 'en';
  }, [language]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch (_) {
      // Ignore
    }
  };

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
