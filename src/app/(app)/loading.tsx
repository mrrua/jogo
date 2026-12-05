/** Skeleton shown while an app page's data loads. */
export default function Loading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="space-y-3">
        <div className="h-10 w-56 rounded-xl bg-white/[0.06]" />
        <div className="h-4 w-72 max-w-full rounded-lg bg-white/[0.04]" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-28 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)]"
          />
        ))}
      </div>
      <div className="space-y-2 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-12 rounded-xl bg-white/[0.04]" />
        ))}
      </div>
    </div>
  );
}
