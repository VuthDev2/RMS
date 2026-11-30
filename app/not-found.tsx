import Link from 'next/link';
import { ArrowLeft, Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-6">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.5]"
        style={{
          backgroundImage:
            'linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)',
          backgroundSize: '76px 76px',
          maskImage: 'radial-gradient(ellipse 60% 55% at 50% 45%, black 10%, transparent 85%)',
          WebkitMaskImage: 'radial-gradient(ellipse 60% 55% at 50% 45%, black 10%, transparent 85%)',
        }}
      />

      <div className="relative w-full max-w-md space-y-8 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-border bg-muted/40 text-muted-foreground">
          <Compass className="size-6" />
        </div>

        <div className="space-y-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            Error 404
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-balance">
            This page does not exist.
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            The link may be out of date, or the page may have moved. Everything else is still
            where you left it.
          </p>
        </div>

        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild className="gap-2 rounded-full px-5">
            <Link href="/">
              <ArrowLeft className="size-4" />
              Back home
            </Link>
          </Button>
          <Button asChild variant="outline" className="rounded-full px-5">
            <Link href="/dashboard/normal">Go to dashboard</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
