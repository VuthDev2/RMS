'use client';

import { useId, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useLanguage } from '@/contexts/language-context';
import { authCopy } from '@/lib/i18n/auth';
import { cn } from '@/lib/utils';

type AuthFieldProps = Omit<React.ComponentProps<'input'>, 'id'> & {
  label: string;
  icon?: LucideIcon;
  hint?: string;
  /** Rendered on the right of the label row, e.g. a "Forgot password?" link. */
  action?: React.ReactNode;
};

export function AuthField({
  label,
  icon: Icon,
  hint,
  action,
  type = 'text',
  className,
  ...props
}: AuthFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const { language } = useLanguage();
  const copy = authCopy[language].common;
  const isPassword = type === 'password';
  const [revealed, setRevealed] = useState(false);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label
          htmlFor={id}
          className="text-sm font-medium leading-none text-foreground tracking-tight"
        >
          {label}
        </Label>
        {action}
      </div>

      <div className="relative group">
        {Icon ? (
          <Icon
            aria-hidden
            className="pointer-events-none absolute left-4 top-1/2 size-4.5 -translate-y-1/2 text-muted-foreground/60 transition-colors group-focus-within:text-primary"
          />
        ) : null}

        <Input
          id={id}
          type={isPassword && revealed ? 'text' : type}
          aria-describedby={hint ? hintId : undefined}
          className={cn(
            'h-12 rounded-xl border-input/80 bg-background/80 px-4 text-sm sm:text-base shadow-2xs backdrop-blur-2xs transition-all duration-150 hover:border-foreground/25 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/10',
            Icon ? 'pl-11' : 'pl-4',
            isPassword ? 'pr-11' : 'pr-4',
            className,
          )}
          {...props}
        />

        {isPassword ? (
          <button
            type="button"
            onClick={() => setRevealed((value) => !value)}
            aria-label={revealed ? copy.hide_password : copy.show_password}
            aria-pressed={revealed}
            className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground/60 outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            {revealed ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
          </button>
        ) : null}
      </div>

      {hint ? (
        <p id={hintId} className="text-xs leading-relaxed text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
