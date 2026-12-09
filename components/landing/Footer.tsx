'use client';

import Link from 'next/link';
import { Building2 } from 'lucide-react';
import { useLanguage } from '@/contexts/language-context';
import { marketingCopy } from '@/lib/i18n/marketing';

export function Footer() {
  const { language } = useLanguage();
  const copy = marketingCopy[language].footer;

  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto max-w-7xl px-6 py-14">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr]">
          <div className="space-y-4">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Building2 className="size-4" aria-hidden />
              </span>
              <span className="text-base font-semibold tracking-tight text-foreground">BONTOB</span>
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">{copy.tagline}</p>
          </div>

          {copy.groups.map((group) => (
            <div key={group.title} className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {group.title}
              </h2>
              <ul className="space-y-2">
                {group.links.map((link) => (
                  <li key={link.href + link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {new Date().getFullYear()} BONTOB {copy.copyright}</p>
          <p>Made for landlords in Cambodia.</p>
        </div>
      </div>
    </footer>
  );
}
