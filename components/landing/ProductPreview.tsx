'use client';

import Link from 'next/link';
import { ArrowRight, Building2, LayoutDashboard, Receipt, Search, Users, Wallet, Wrench, Zap } from 'lucide-react';
import { useLanguage } from '@/contexts/language-context';
import { marketingCopy } from '@/lib/i18n/marketing';
import { cn } from '@/lib/utils';

const RAIL = [
  { icon: LayoutDashboard, key: 'dashboard' },
  { icon: Zap, key: 'meters' },
  { icon: Users, key: 'tenants' },
  { icon: Receipt, key: 'invoices' },
  { icon: Wrench, key: 'repairs' },
] as const;

/**
 * A still, non-interactive rendering of the landlord dashboard, built from the
 * same design tokens as the real product. The numbers are labelled sample data
 * rather than invented claims, so the page shows what the workspace looks like
 * without pretending to be a live account.
 */
export function ProductPreview() {
  const { language } = useLanguage();
  const copy = marketingCopy[language];
  const preview = copy.preview;
  const isKh = language === 'kh';

  const statusStyles: Record<string, string> = {
    paid: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    unpaid: 'bg-rose-500/10 text-rose-700 dark:text-rose-400',
    vacant: 'bg-muted text-muted-foreground',
  };

  return (
    <section id="preview" className="border-b border-border bg-background">
      <div className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-center lg:gap-12">
          <div className="max-w-md space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              {preview.eyebrow}
            </p>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {preview.heading}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{preview.desc}</p>
            <Link
              href="/ecosystem"
              className="inline-flex items-center gap-1.5 pt-1 text-sm font-semibold text-primary hover:underline"
            >
              {preview.cta}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>

          {/* Window frame */}
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-3 py-2">
              <span className="size-2 rounded-full bg-border" />
              <span className="size-2 rounded-full bg-border" />
              <span className="size-2 rounded-full bg-border" />
              <span className="ml-2 truncate rounded-md border border-border bg-card px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                bontob.app/dashboard
              </span>
              <span className="ml-auto text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                {preview.note}
              </span>
            </div>

            <div className="flex">
              {/* Rail */}
              <div className="hidden w-12 shrink-0 flex-col items-center gap-1 border-r border-border bg-muted/20 py-3 sm:flex">
                <span className="mb-2 flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Building2 className="size-3.5" aria-hidden />
                </span>
                {RAIL.map(({ icon: Icon, key }, index) => (
                  <span
                    key={key}
                    aria-hidden
                    className={cn(
                      'flex size-8 items-center justify-center rounded-lg',
                      index === 0 ? 'bg-primary/10 text-primary' : 'text-muted-foreground/70'
                    )}
                  >
                    <Icon className="size-3.5" />
                  </span>
                ))}
              </div>

              {/* Panel body */}
              <div className="min-w-0 flex-1 bg-background/60 p-3 sm:p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {isKh ? 'ទិដ្ឋភាពទូទៅនៃផ្ទះជួល' : 'Rental overview'}
                    </p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {isKh ? 'ធ្នូ 2026' : 'December 2026'}
                    </p>
                  </div>
                  <span className="hidden items-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1 text-[10px] text-muted-foreground sm:flex">
                    <Search className="size-3" aria-hidden />
                    {isKh ? 'ស្វែងរកបន្ទប់...' : 'Search rooms...'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {preview.kpis.map((kpi) => (
                    <div key={kpi.label} className="rounded-lg border border-border bg-card p-2.5">
                      <p className="truncate text-[11px] font-medium text-muted-foreground">{kpi.label}</p>
                      <p className="mt-1 font-mono text-sm font-semibold tracking-tight text-foreground">
                        {kpi.value}
                      </p>
                      <p className="mt-0.5 hidden truncate text-[11px] leading-snug text-muted-foreground sm:block">
                        {kpi.hint}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-3 grid gap-2 md:grid-cols-[minmax(0,1fr)_120px]">
                  <div className="overflow-hidden rounded-lg border border-border bg-card">
                    <div className="flex items-center justify-between border-b border-border px-2.5 py-1.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {preview.table_title}
                      </p>
                      <Wallet className="size-3 text-muted-foreground" aria-hidden />
                    </div>
                    <table className="w-full text-left">
                      <thead>
                        <tr className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          <th className="px-2.5 py-1 font-medium">{preview.col_room}</th>
                          <th className="px-2 py-1 font-medium">{preview.col_tenant}</th>
                          <th className="px-2.5 py-1 text-right font-medium">{preview.col_rent}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {preview.rows.map((row) => (
                          <tr key={row.room}>
                            <td className="px-2.5 py-1.5 font-mono text-[11px] font-semibold text-foreground">
                              {row.room}
                            </td>
                            <td className="px-2 py-1.5">
                              <span className="flex items-center gap-1.5">
                                <span className="truncate text-[11px] text-foreground">{row.tenant}</span>
                                <span
                                  className={cn(
                                    'shrink-0 rounded px-1 py-px text-[10px] font-medium',
                                    statusStyles[row.status]
                                  )}
                                >
                                  {preview[row.status as 'paid' | 'unpaid' | 'vacant']}
                                </span>
                              </span>
                            </td>
                            <td className="px-2.5 py-1.5 text-right font-mono text-[11px] text-muted-foreground">
                              {row.rent}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-border bg-card p-3">
                    <div className="relative">
                      <svg viewBox="0 0 36 36" className="size-16 -rotate-90" aria-hidden>
                        <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" className="stroke-muted" />
                        <circle
                          cx="18"
                          cy="18"
                          r="15.5"
                          fill="none"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          pathLength={100}
                          strokeDasharray="87 13"
                          className="stroke-primary"
                        />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center font-mono text-[11px] font-semibold text-foreground">
                        87%
                      </span>
                    </div>
                    <div className="text-center">
                      <p className="text-[11px] font-semibold text-foreground">{preview.collection_title}</p>
                      <p className="text-[10px] leading-tight text-muted-foreground">{preview.collection_hint}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
