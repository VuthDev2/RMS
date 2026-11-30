'use client';

import { Reveal, Section, SectionHeading } from '@/components/portfolio/Reveal';
import { experience } from '@/lib/portfolio/data';

export function Experience() {
  return (
    <Section id="experience">
      <SectionHeading
        label="Experience"
        title={
          <>
            A short <span className="text-muted-foreground/50">history.</span>
          </>
        }
      />

      <ol className="mt-16 space-y-0">
        {experience.map((role, index) => (
          <Reveal key={`${role.company}-${role.period}`} delay={index * 0.06}>
            <li className="group grid gap-6 border-t border-border py-10 md:grid-cols-12 md:gap-8 md:py-12">
              <div className="md:col-span-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                  {role.period}
                </span>
              </div>

              <div className="md:col-span-9">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h3 className="text-xl font-semibold tracking-tight">{role.title}</h3>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-sm font-medium text-muted-foreground">{role.company}</span>
                  <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                    {role.location}
                  </span>
                </div>

                <p className="mt-4 max-w-[58ch] text-sm leading-relaxed text-foreground/80">
                  {role.summary}
                </p>

                <ul className="mt-5 space-y-2">
                  {role.points.map((point) => (
                    <li key={point} className="flex gap-3 text-sm leading-relaxed text-muted-foreground">
                      <span className="mt-[9px] size-1 shrink-0 rounded-full bg-primary/70" aria-hidden />
                      <span className="max-w-[56ch]">{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          </Reveal>
        ))}
      </ol>
    </Section>
  );
}
