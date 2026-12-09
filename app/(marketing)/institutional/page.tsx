'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Navigation } from '@/components/landing/Navigation';
import { Footer } from '@/components/landing/Footer';
import { TEAM_ICONS } from '@/components/landing/constants';
import { useLanguage } from '@/contexts/language-context';
import { marketingCopy } from '@/lib/i18n/marketing';

export default function InstitutionalPage() {
  const { language } = useLanguage();
  const copy = marketingCopy[language].pages.teams;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navigation />

      <main className="pt-16">
        <div className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
          <div className="max-w-2xl space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              {copy.badge}
            </p>
            <h1 className="text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
              {copy.title_a}{' '}
              <span className="text-muted-foreground">{copy.title_b}</span>
            </h1>
            <p className="text-base leading-relaxed text-muted-foreground">{copy.desc}</p>
          </div>

          <div className="mt-12 grid gap-4 lg:grid-cols-3">
            {copy.cards.map((card, index) => {
              const Icon = TEAM_ICONS[index] ?? TEAM_ICONS[0];
              return (
                <div
                  key={card.title}
                  className="flex flex-col rounded-xl border border-border bg-card p-6"
                >
                  <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-primary">
                    <Icon className="size-4.5" aria-hidden />
                  </span>
                  <h2 className="mt-4 text-base font-semibold text-foreground">{card.title}</h2>
                  <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">
                    {card.desc}
                  </p>
                  <p className="mt-4 border-t border-border pt-3 text-xs font-medium text-muted-foreground">
                    {card.stat}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-col items-start justify-between gap-5 rounded-xl border border-border bg-muted/30 p-6 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                {copy.oversight_title}
              </h2>
              <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {copy.oversight_desc}
              </p>
            </div>
            <Button className="h-10 shrink-0 rounded-lg px-5 text-sm font-semibold" asChild>
              <Link href="/signup">{copy.oversight_cta}</Link>
            </Button>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
