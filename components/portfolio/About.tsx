'use client';

import { Reveal, Section, SectionHeading } from '@/components/portfolio/Reveal';
import { about } from '@/lib/portfolio/data';

export function About() {
  return (
    <Section id="about">
      <div className="grid gap-16 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-6">
          <SectionHeading label={about.eyebrow} title={about.title} />
          <div className="mt-8 space-y-6 border-l border-border pl-6">
            {about.paragraphs.map((paragraph, index) => (
              <Reveal key={index} delay={index * 0.06}>
                <p className="max-w-[54ch] text-[15px] leading-relaxed text-muted-foreground">
                  {paragraph}
                </p>
              </Reveal>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 lg:pt-4">
          <Reveal>
            <div className="mb-2 flex items-center justify-between border-b border-border pb-3">
              <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
                How I work
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
                04
              </span>
            </div>
          </Reveal>
          <ul className="divide-y divide-border/70">
            {about.principles.map((principle, index) => (
              <Reveal key={principle.title} delay={index * 0.06}>
                <li className="group flex gap-5 py-6 transition-colors hover:bg-muted/20">
                  <span className="mt-1 font-mono text-[10px] tabular-nums text-primary">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-semibold tracking-tight">{principle.title}</h3>
                    <p className="max-w-[46ch] text-sm leading-relaxed text-muted-foreground">
                      {principle.body}
                    </p>
                  </div>
                </li>
              </Reveal>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}
