export default function NormalDashboardLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <div className="border-b border-border/40 pb-5">
        <div className="h-6 w-56 animate-pulse rounded-md bg-muted" />
        <div className="mt-2 h-4 w-80 animate-pulse rounded bg-muted/60" />
      </div>

      <div className="grid gap-3.5 grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-24 animate-pulse rounded-xl border border-border/60 bg-muted/40"
            style={{ animationDelay: `${index * 80}ms` }}
          />
        ))}
      </div>

      <div className="h-72 animate-pulse rounded-xl border border-border/50 bg-muted/40" />

      <span className="sr-only" role="status">
        Loading dashboard
      </span>
    </div>
  );
}
