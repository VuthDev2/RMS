'use client';

import { useState } from 'react';
import { ArrowUpRight, Check, Copy, Mail } from 'lucide-react';
import { Reveal, SectionLabel } from '@/components/portfolio/Reveal';
import { profile, socials } from '@/lib/portfolio/data';

export function Contact() {
  const [copied, setCopied] = useState(false);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable — the mailto link below still works */
    }
  };

  return (
    <section id="contact" className="relative scroll-mt-24 overflow-hidden border-t border-border">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[420px] opacity-[0.14] blur-[120px]"
        style={{ background: 'var(--primary)' }}
      />

      <div className="relative mx-auto w-full max-w-6xl px-6 py-24 md:py-32">
        <Reveal>
          <SectionLabel>Contact</SectionLabel>
        </Reveal>

        <div className="mt-10 grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Reveal delay={0.05}>
              <h2 className="text-[clamp(2.2rem,5vw,3.8rem)] font-semibold leading-[1.02] tracking-[-0.03em] text-balance">
                Have something worth building?
              </h2>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="mt-6 max-w-lg text-base leading-relaxed text-muted-foreground md:text-lg">
                I take on a small number of projects at a time — typically product engineering,
                platform rebuilds, or design systems that need to last. Tell me what you are working
                on.
              </p>
            </Reveal>

            <Reveal delay={0.15}>
              <div className="mt-10 flex flex-wrap items-center gap-3">
                <a
                  href={`mailto:${profile.email}`}
                  className="group inline-flex items-center gap-2.5 rounded-full bg-foreground px-6 py-3.5 text-sm font-semibold text-background transition-all hover:gap-3.5"
                >
                  <Mail className="size-4" />
                  {profile.email}
                  <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </a>
                <button
                  type="button"
                  onClick={copyEmail}
                  className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-3.5 text-sm font-semibold transition-colors hover:bg-muted"
                  aria-live="polite"
                >
                  {copied ? <Check className="size-4 text-emerald-500" /> : <Copy className="size-4" />}
                  {copied ? 'Copied' : 'Copy address'}
                </button>
              </div>
            </Reveal>
          </div>

          <div className="lg:col-span-5">
            <Reveal delay={0.1}>
              <div className="mb-2 flex items-center justify-between border-b border-border pb-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
                  Elsewhere
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
                  {String(socials.length).padStart(2, '0')}
                </span>
              </div>
            </Reveal>
            <ul className="divide-y divide-border/70">
              {socials.map((social, index) => (
                <Reveal key={social.label} delay={0.12 + index * 0.04}>
                  <li>
                    <a
                      href={social.href}
                      target={social.href.startsWith('http') ? '_blank' : undefined}
                      rel="noreferrer"
                      className="group flex items-center justify-between gap-4 py-4"
                    >
                      <span className="flex items-center gap-3">
                        <social.icon className="size-4 text-muted-foreground transition-colors group-hover:text-primary" />
                        <span className="text-sm font-medium">{social.label}</span>
                      </span>
                      <span className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
                        {social.handle}
                        <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                      </span>
                    </a>
                  </li>
                </Reveal>
              ))}
            </ul>
          </div>
        </div>

        <footer className="mt-20 flex flex-col gap-4 border-t border-border pt-8 sm:flex-row sm:items-center sm:justify-between">
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            © {new Date().getFullYear()} {profile.name}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Built with Next.js · TypeScript · Tailwind
          </span>
        </footer>
      </div>
    </section>
  );
}
