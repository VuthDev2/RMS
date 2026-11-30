import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

type AlertVariant = 'error' | 'success' | 'info';

const STYLES: Record<AlertVariant, { wrapper: string; icon: string; Icon: typeof AlertCircle }> = {
  error: {
    wrapper: 'border-destructive/20 bg-destructive/10 text-destructive',
    icon: 'text-destructive',
    Icon: AlertCircle,
  },
  success: {
    wrapper: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    icon: 'text-emerald-600 dark:text-emerald-400',
    Icon: CheckCircle2,
  },
  info: {
    wrapper: 'border-border/80 bg-muted/60 text-muted-foreground',
    icon: 'text-muted-foreground',
    Icon: Info,
  },
};

export function AuthAlert({
  variant = 'error',
  children,
  className,
}: {
  variant?: AlertVariant;
  children: React.ReactNode;
  className?: string;
}) {
  const { wrapper, icon, Icon } = STYLES[variant];

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium leading-relaxed shadow-2xs',
        wrapper,
        className,
      )}
    >
      <Icon aria-hidden className={cn('mt-0.5 size-4 shrink-0', icon)} />
      <span className="flex-1">{children}</span>
    </div>
  );
}
