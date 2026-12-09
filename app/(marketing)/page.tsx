'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Check, ArrowRight } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Navigation } from '@/components/landing/Navigation';
import { Hero } from '@/components/landing/Hero';
import { ProductPreview } from '@/components/landing/ProductPreview';
import { Footer } from '@/components/landing/Footer';
import { FEATURE_ICONS } from '@/components/landing/constants';
import { useLanguage } from '@/contexts/language-context';
import { marketingCopy } from '@/lib/i18n/marketing';
import { cn } from '@/lib/utils';

export default function LandingPage() {
  const { language } = useLanguage();
  const copy = marketingCopy[language];
  const isKh = language === 'kh';

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navigation />
      <Hero />

      {/* Product facts */}
      <section className="border-b border-border bg-muted/30">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-6 py-8 lg:grid-cols-4">
          {copy.stats.map((stat) => (
            <div key={stat.label}>
              <p className="text-base font-semibold tracking-tight text-foreground">{stat.value}</p>
              <p className="text-xs text-muted-foreground">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      <ProductPreview />

      {/* Modules */}
      <section id="features" className="border-b border-border bg-background">
        <div className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              {copy.features.eyebrow}
            </p>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {copy.features.heading}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {copy.features.subtitle}
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {copy.features.items.map((item, index) => {
              const Icon = FEATURE_ICONS[index] ?? FEATURE_ICONS[0];
              return (
                <div
                  key={item.title}
                  className="flex flex-col rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/30"
                >
                  <span className="mb-4 flex size-9 items-center justify-center rounded-lg bg-muted text-primary">
                    <Icon className="size-4.5" aria-hidden />
                  </span>
                  <h3 className="text-sm font-semibold text-foreground">{item.title}</h3>
                  <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">
                    {item.desc}
                  </p>
                  <ul className="mt-3 space-y-1.5 border-t border-border pt-3">
                    {item.points.map((point) => (
                      <li key={point} className="flex items-start gap-2 text-xs text-muted-foreground">
                        <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Workflow */}
      <section className="border-b border-border bg-muted/30">
        <div className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              {copy.workflow.eyebrow}
            </p>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {copy.workflow.heading}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {copy.workflow.subtitle}
            </p>
          </div>

          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {copy.workflow.steps.map((step, index) => (
              <li key={step.title} className="rounded-xl border border-border bg-card p-5">
                <span className="flex size-7 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">
                  {index + 1}
                </span>
                <h3 className="mt-3 text-sm font-semibold text-foreground">{step.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-b border-border bg-background">
        <div className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              {copy.pricing.eyebrow}
            </p>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {copy.pricing.title_a}{' '}
              <span className="text-muted-foreground">{copy.pricing.title_b}</span>
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{copy.pricing.desc}</p>
          </div>

          <div className="mt-10 grid gap-4 lg:grid-cols-3">
            {copy.pricing.plans.map((plan, index) => {
              const highlighted = index === 1;
              return (
                <div
                  key={plan.cta}
                  className={cn(
                    'relative flex flex-col rounded-xl border bg-card p-6',
                    highlighted ? 'border-primary shadow-sm' : 'border-border'
                  )}
                >
                  {highlighted && (
                    <span className="absolute -top-2.5 left-6 rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold text-primary-foreground">
                      {copy.pricing.recommended}
                    </span>
                  )}

                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {['Normal', 'Pro', 'Premium'][index]}
                    </p>
                    <p className="flex items-baseline gap-1">
                      <span className="text-3xl font-semibold tracking-tight text-foreground">
                        ${plan.price}
                      </span>
                      <span className="text-xs font-medium text-muted-foreground">
                        {copy.pricing.per_month}
                      </span>
                    </p>
                    <p className="text-sm leading-relaxed text-muted-foreground">{plan.desc}</p>
                  </div>

                  <ul className="mt-5 flex-1 space-y-2.5 border-t border-border pt-5">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2 text-sm text-foreground/80">
                        <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <Button
                    className="mt-6 h-10 w-full rounded-lg text-sm font-semibold"
                    variant={highlighted ? 'default' : 'outline'}
                    asChild
                  >
                    <Link href="/signup">{plan.cta}</Link>
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-b border-border bg-muted/30">
        <div className="mx-auto max-w-3xl px-6 py-16 lg:py-20">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {copy.faq.heading}
          </h2>

          <Accordion type="single" collapsible className="mt-6 space-y-2">
            {copy.faq.items.map((item, index) => (
              <AccordionItem
                key={item.q}
                value={`item-${index}`}
                className="rounded-lg border border-border bg-card px-5 last:border-b"
              >
                <AccordionTrigger className="py-4 text-left text-sm font-semibold text-foreground hover:no-underline">
                  {item.q}
                </AccordionTrigger>
                <AccordionContent className="pb-4 text-sm leading-relaxed text-muted-foreground">
                  {item.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* Call to action */}
      <section className="bg-background">
        <div className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
          <div className="flex flex-col items-start justify-between gap-6 rounded-xl border border-border bg-card p-8 sm:flex-row sm:items-center lg:px-10">
            <div className="space-y-2">
              <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                {copy.cta.title}
              </h2>
              <p className="text-sm text-muted-foreground">{copy.cta.desc}</p>
            </div>
            <div className="flex shrink-0 gap-3">
              <Button className="h-10 rounded-lg px-5 text-sm font-semibold" asChild>
                <Link href="/signup">{copy.cta.start}</Link>
              </Button>
              <Button variant="outline" className="h-10 rounded-lg px-5 text-sm font-semibold" asChild>
                <Link href="/login">
                  {isKh ? 'ចូលប្រើ' : 'Log in'}
                  <ArrowRight className="ml-1.5 size-4" aria-hidden />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
