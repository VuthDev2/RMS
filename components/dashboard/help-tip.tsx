'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { CheckCircle2, ChevronRight, CircleHelp } from 'lucide-react';

import { useLanguage } from '@/contexts/language-context';
import { cn } from '@/lib/utils';

/**
 * Plain-language help for landlords with low digital literacy.
 *
 * `HelpTip` is a tappable "?" next to a label: tapping (or keyboard-focusing and
 * pressing Enter) opens a one-or-two-sentence explanation in everyday words.
 * It deliberately does NOT rely on hover tooltips, which phones can't show.
 */
export function HelpTip({ text, label }: { text: string; label?: string }) {
  const { language } = useLanguage();
  const isKh = language === 'kh';
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const wrapRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <span ref={wrapRef} className="relative inline-flex align-middle">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={label ?? (isKh ? 'ពន្យល់ពាក្យនេះ' : 'Explain this')}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <CircleHelp className="size-4" aria-hidden />
      </button>
      {open && (
        <span
          id={panelId}
          role="note"
          className="absolute left-0 top-full z-50 mt-1 block w-56 max-w-[80vw] rounded-lg border border-border bg-popover px-3 py-2 text-xs font-normal normal-case leading-relaxed tracking-normal text-popover-foreground shadow-md"
        >
          {text}
        </span>
      )}
    </span>
  );
}

/** Label + plain-word explanation pair for KPI rows, forms and tables. */
export function Glossary({
  term,
  explain,
  explainEn,
}: {
  term: ReactNode;
  /** Khmer plain explanation (shown when the UI is in Khmer). */
  explain: string;
  explainEn: string;
}) {
  const { language } = useLanguage();
  return (
    <span className="inline-flex items-center gap-1">
      <span>{term}</span>
      <HelpTip text={language === 'kh' ? explain : explainEn} />
    </span>
  );
}

export interface StepGuideStep {
  /** Stable key for React lists. */
  key: string;
  title: string;
  hint: string;
  href: string;
  state: 'done' | 'active' | 'todo';
  cta: string;
}

/**
 * Numbered monthly rhythm ("what do I do, in what order").
 *
 * Presentational only: callers derive each step's state from real data
 * (rooms exist, bills exist, all paid) — never a stored "done" flag.
 */
export function StepGuide({
  title,
  steps,
  allDoneText,
}: {
  title: string;
  steps: StepGuideStep[];
  allDoneText: string;
}) {
  const allDone = steps.every((step) => step.state === 'done');

  return (
    <section aria-label={title} className="rounded-xl border border-border bg-card shadow-2xs">
      <div className="border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      </div>
      {allDone ? (
        <p className="flex items-center gap-2.5 px-4 py-3.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="size-5 shrink-0" aria-hidden />
          {allDoneText}
        </p>
      ) : (
        <ol className="divide-y divide-border/60">
          {steps.map((step, index) => {
            const done = step.state === 'done';
            return (
              <li key={step.key}>
                <Link
                  href={step.href}
                  className={cn(
                    'flex min-h-11 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40',
                    step.state === 'active' && 'bg-primary/5 hover:bg-primary/10'
                  )}
                  aria-current={step.state === 'active' ? 'step' : undefined}
                >
                  <span
                    aria-hidden
                    className={cn(
                      'flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                      done
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                        : step.state === 'active'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground'
                    )}
                  >
                    {done ? <CheckCircle2 className="size-4.5" aria-hidden /> : index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">
                      {step.title}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{step.hint}</span>
                  </span>
                  <span
                    className={cn(
                      'inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold',
                      done ? 'text-emerald-700 dark:text-emerald-400' : 'text-primary'
                    )}
                  >
                    {done ? '' : step.cta}
                    <ChevronRight className="size-4" aria-hidden />
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
