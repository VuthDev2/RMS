'use client';

import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, ExternalLink } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Reveal, Section, SectionHeading } from '@/components/portfolio/Reveal';
import { projects, type Project } from '@/lib/portfolio/data';
import { cn } from '@/lib/utils';

/* ────────────────────────────────────────────────────────────────────────────
   Visual
   ──────────────────────────────────────────────────────────────────────────── */

function ProjectVisual({ project, className }: { project: Project; className?: string }) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-lg border border-border/80 bg-gradient-to-br from-muted/60 via-background to-muted/30',
        className,
      )}
    >
      <div
        aria-hidden
        className="absolute inset-0 opacity-[0.55]"
        style={{
          backgroundImage:
            'linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
      />
      {project.cover ? (
        <img
          src={project.cover}
          alt={`${project.name} interface`}
          className="relative h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="relative flex h-full min-h-[220px] flex-col justify-between p-6">
          <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            {project.category}
          </span>
          <div className="space-y-2">
            <p className="text-2xl font-semibold tracking-tight">{project.name}</p>
            <p className="max-w-[22ch] font-mono text-[10px] uppercase leading-relaxed tracking-[0.18em] text-muted-foreground">
              {project.tagline}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   Case study dialog
   ──────────────────────────────────────────────────────────────────────────── */

function CaseStudy({ project }: { project: Project }) {
  return (
    <DialogContent className="max-h-[88vh] gap-0 overflow-y-auto p-0 sm:max-w-3xl">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background/95 px-6 py-4 backdrop-blur-xl sm:px-8">
        <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
          Case study — {project.index}
        </span>
        <span className="mr-8 font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
          {project.year}
        </span>
      </div>

      <div className="px-6 pb-10 pt-8 sm:px-8">
        <DialogHeader className="space-y-4 text-left">
          <DialogTitle className="text-3xl font-semibold tracking-tight sm:text-4xl">
            {project.name}
          </DialogTitle>
          <DialogDescription className="text-base leading-relaxed">
            {project.tagline}
          </DialogDescription>
        </DialogHeader>

        <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border/70 sm:grid-cols-4">
          {project.metrics.map((metric) => (
            <div key={metric.label} className="bg-background px-4 py-4">
              <dt className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
                {metric.label}
              </dt>
              <dd className="mt-1.5 text-lg font-semibold tracking-tight">{metric.value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-8 space-y-8">
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <h4 className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
                Role
              </h4>
              <p className="mt-2 text-sm leading-relaxed">{project.role}</p>
            </div>
            <div>
              <h4 className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
                Stack
              </h4>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {project.stack.map((tech) => (
                  <span
                    key={tech}
                    className="rounded border border-border bg-muted/40 px-2 py-1 font-mono text-[10px] tracking-tight text-muted-foreground"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-8">
            <div>
              <h4 className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
                Context
              </h4>
              <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-foreground/80">
                {project.caseStudy.context}
              </p>
            </div>

            <div className="border-l-2 border-primary/60 pl-5">
              <h4 className="font-mono text-[10px] uppercase tracking-[0.24em] text-primary">
                The problem
              </h4>
              <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed">
                {project.caseStudy.problem}
              </p>
            </div>

            <div>
              <h4 className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
                Approach
              </h4>
              <ol className="mt-4 space-y-4">
                {project.caseStudy.approach.map((step, index) => (
                  <li key={index} className="flex gap-4">
                    <span className="mt-0.5 font-mono text-[10px] tabular-nums text-primary">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <p className="max-w-[62ch] text-sm leading-relaxed text-foreground/80">
                      {step}
                    </p>
                  </li>
                ))}
              </ol>
            </div>

            <div>
              <h4 className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
                Outcome
              </h4>
              <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-foreground/80">
                {project.caseStudy.outcome}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-5">
              <h4 className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
                Notable details
              </h4>
              <ul className="mt-3 space-y-2">
                {project.caseStudy.highlights.map((highlight) => (
                  <li key={highlight} className="flex items-start gap-2.5 text-sm">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    <span className="text-foreground/80">{highlight}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {project.links?.length ? (
            <div className="flex flex-wrap gap-3 border-t border-border pt-6">
              {project.links.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs font-semibold transition-colors hover:bg-muted"
                >
                  {link.label}
                  <ExternalLink className="size-3.5" />
                </a>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </DialogContent>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   Cards
   ──────────────────────────────────────────────────────────────────────────── */

function FeaturedCard({ project, onOpen }: { project: Project; onOpen: () => void }) {
  return (
    <Reveal>
      <article className="group relative overflow-hidden rounded-xl border border-border bg-card/40 transition-colors hover:border-primary/40">
        <div className="grid lg:grid-cols-5">
          <div className="relative order-1 lg:col-span-3">
            <ProjectVisual project={project} className="h-full min-h-[260px] rounded-none border-0 lg:min-h-[420px]" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/70 via-transparent to-transparent lg:bg-gradient-to-r" />
            <span className="absolute left-5 top-5 rounded-full border border-border bg-background/90 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.22em] backdrop-blur">
              {project.category}
            </span>
          </div>

          <div className="order-2 flex flex-col justify-between gap-8 p-6 sm:p-8 lg:col-span-2">
            <div className="space-y-4">
              <div className="flex items-baseline justify-between gap-4">
                <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
                  {project.index}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  {project.year}
                </span>
              </div>
              <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl">{project.name}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{project.summary}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {project.stack.slice(0, 5).map((tech) => (
                  <span
                    key={tech}
                    className="rounded border border-border/80 px-2 py-1 font-mono text-[10px] text-muted-foreground"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <dl className="grid grid-cols-2 gap-3">
                {project.metrics.slice(0, 2).map((metric) => (
                  <div key={metric.label} className="rounded-md border border-border/70 bg-background/60 px-3 py-2.5">
                    <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
                      {metric.label}
                    </dt>
                    <dd className="mt-0.5 text-base font-semibold tracking-tight">{metric.value}</dd>
                  </div>
                ))}
              </dl>
              <button
                type="button"
                onClick={onOpen}
                className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-foreground transition-all hover:gap-3"
              >
                Read the case study
                <ArrowRight className="size-3.5" />
              </button>
            </div>
          </div>
        </div>
      </article>
    </Reveal>
  );
}

function ProjectCard({
  project,
  onOpen,
  delay,
}: {
  project: Project;
  onOpen: () => void;
  delay: number;
}) {
  return (
    <Reveal delay={delay}>
      <button
        type="button"
        onClick={onOpen}
        className="group relative flex h-full w-full flex-col overflow-hidden rounded-xl border border-border bg-card/40 text-left transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl hover:shadow-primary/5"
      >
        <ProjectVisual project={project} className="min-h-[180px] rounded-none border-0 border-b" />
        <div className="flex flex-1 flex-col justify-between gap-6 p-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
                {project.index}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                {project.year}
              </span>
            </div>
            <h3 className="text-xl font-semibold tracking-tight">{project.name}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">{project.summary}</p>
          </div>
          <div className="flex items-center justify-between border-t border-border/70 pt-4">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              {project.category}
            </span>
            <ArrowUpRight className="size-4 text-muted-foreground transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
          </div>
        </div>
      </button>
    </Reveal>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   Section
   ──────────────────────────────────────────────────────────────────────────── */

export function Work() {
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const featured = projects.filter((project) => project.featured);
  const rest = projects.filter((project) => !project.featured);
  const active = projects.find((project) => project.slug === openSlug) ?? null;

  return (
    <Section id="work">
      <SectionHeading
        label="Selected work"
        title={
          <>
            Products, not <span className="text-muted-foreground/50">mockups.</span>
          </>
        }
        description="Each project below shipped: real data models, real edge cases, real users. Open a case study for the decisions behind the interface."
      />

      <div className="mt-16 space-y-6">
        {featured.map((project) => (
          <FeaturedCard key={project.slug} project={project} onOpen={() => setOpenSlug(project.slug)} />
        ))}

        {rest.length > 0 && (
          <div className="grid gap-6 pt-6 md:grid-cols-2">
            {rest.map((project, index) => (
              <ProjectCard
                key={project.slug}
                project={project}
                delay={index * 0.08}
                onOpen={() => setOpenSlug(project.slug)}
              />
            ))}
          </div>
        )}
      </div>

      <Dialog open={Boolean(active)} onOpenChange={(open) => !open && setOpenSlug(null)}>
        {active ? <CaseStudy project={active} /> : null}
      </Dialog>
    </Section>
  );
}
