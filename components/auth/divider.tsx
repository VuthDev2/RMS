/** Minimal hairline rule with a subtle uppercase or sentence-case label. */
export function Divider({ label = 'or continue with' }: { label?: string }) {
  return (
    <div className="relative my-2 flex items-center justify-center">
      <div className="absolute inset-0 flex items-center">
        <div className="w-full border-t border-border/70" />
      </div>
      <span className="relative bg-card px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
        {label}
      </span>
    </div>
  );
}
