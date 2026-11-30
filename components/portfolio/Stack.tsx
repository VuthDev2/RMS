'use client';

import { Reveal, Section, SectionHeading } from '@/components/portfolio/Reveal';
import { stackGroups } from '@/lib/portfolio/data';

export function Stack() {
  return (
    <Section id="stack">
      <SectionHeading
        label="Toolkit"
        title={
          <>
            The stack I <span className="text-muted-foreground/50">trust.</span>
          </>
        }
        description="Chosen for how they behave at year three, not how they demo on day one."
      />

      <div className="mt-16 grid gap-px overflow-hidden rounded-lg border border-border bg-border/70 sm:grid-cols-2">
        {stackGroups.map((group, index) => (
          <Reveal key={group.title} delay={index * 0.05} className="bg-background">
            <div className="flex h-full flex-col gap-5 p-6 sm:p-8">
              <div className="flex items-center justify-between">
                <h3 className="font-mono text-[10px] uppercase tracking-[0.28em] text-foreground">
                  {group.title}
                </h3>
                <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                  {String(group.items.length).padStart(2, '0')}
                </span>
              </div>
              <ul className="flex flex-wrap gap-1.5">
                {group.items.map((item) => (
                  <li
                    key={item}
                    className="rounded border border-border/80 bg-muted/30 px-2.5 py-1.5 font-mono text-[11px] tracking-tight text-foreground/80 transition-colors hover:border-primary/40 hover:text-foreground"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}
