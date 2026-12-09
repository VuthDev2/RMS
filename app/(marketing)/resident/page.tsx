'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Navigation } from '@/components/landing/Navigation';
import { Footer } from '@/components/landing/Footer';
import { PORTAL_ICONS } from '@/components/landing/constants';
import { useLanguage } from '@/contexts/language-context';
import { marketingCopy } from '@/lib/i18n/marketing';

export default function ResidentPage() {
  const { language } = useLanguage();
  const copy = marketingCopy[language].pages.portal;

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
            {copy.features.map((feature, index) => {
              const Icon = PORTAL_ICONS[index] ?? PORTAL_ICONS[0];
              return (
                <div key={feature.title} className="rounded-xl border border-border bg-card p-6">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-primary">
                    <Icon className="size-4.5" aria-hidden />
                  </span>
                  <h2 className="mt-4 text-base font-semibold text-foreground">{feature.title}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {feature.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-6 rounded-xl border border-border bg-card p-6">
            <div className="max-w-2xl space-y-1.5">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                {copy.access_title}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">{copy.access_desc}</p>
            </div>

            <ol className="mt-6 grid gap-4 sm:grid-cols-3">
              {copy.access_steps.map((step, index) => (
                <li key={step.title} className="rounded-lg border border-border bg-muted/30 p-4">
                  <span className="flex size-6 items-center justify-center rounded-full bg-background text-xs font-semibold text-foreground">
                    {index + 1}
                  </span>
                  <h3 className="mt-3 text-sm font-semibold text-foreground">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.desc}</p>
                </li>
              ))}
            </ol>

            <div className="mt-6 border-t border-border pt-5">
              <Button className="h-10 rounded-lg px-5 text-sm font-semibold" asChild>
                <Link href="/signup">{language === 'kh' ? 'បង្កើតគណនី' : 'Create an account'}</Link>
              </Button>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
