'use client';

import React from 'react';
import { useLanguage } from '@/contexts/language-context';
import { cn } from '@/lib/utils';
import { Globe } from 'lucide-react';

interface LanguageToggleProps {
  className?: string;
  variant?: 'pill' | 'dropdown' | 'compact';
}

export function LanguageToggle({ className, variant = 'pill' }: LanguageToggleProps) {
  const { language, setLanguage } = useLanguage();

  if (variant === 'compact') {
    return (
      <button
        type="button"
        onClick={() => setLanguage(language === 'kh' ? 'en' : 'kh')}
        className={cn(
          "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 py-1.5 rounded-xl border border-border/60 bg-background/60 hover:bg-muted text-xs font-semibold text-foreground transition-all cursor-pointer shadow-xs",
          className
        )}
        title={language === 'kh' ? "Switch to English" : "ប្តូរទៅជាភាសាខ្មែរ"}
      >
        <Globe className="size-3.5 text-muted-foreground" />
        <span className="font-mono text-xs font-bold uppercase tracking-wider">
          {language === 'kh' ? '🇰🇭 ខ្មែរ' : '🇬🇧 EN'}
        </span>
      </button>
    );
  }

  return (
    <div
      className={cn(
        "inline-flex shrink-0 items-center whitespace-nowrap p-0.5 rounded-xl bg-muted/60 dark:bg-muted/30 border border-border/60 backdrop-blur-sm",
        className
      )}
    >
      <button
        type="button"
        onClick={() => setLanguage('kh')}
        className={cn(
          "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer",
          language === 'kh'
            ? "bg-white dark:bg-card text-foreground shadow-xs border border-border/40 font-bold"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <span className="text-xs">🇰🇭</span>
        <span className="tracking-tight">ខ្មែរ</span>
      </button>
      <button
        type="button"
        onClick={() => setLanguage('en')}
        className={cn(
          "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer",
          language === 'en'
            ? "bg-white dark:bg-card text-foreground shadow-xs border border-border/40 font-bold"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <span className="text-xs">🇬🇧</span>
        <span className="font-mono tracking-tight">EN</span>
      </button>
    </div>
  );
}
