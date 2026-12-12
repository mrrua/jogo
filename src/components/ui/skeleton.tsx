import { cn } from "@/lib/utils";

/** Placeholder block for loading screens; visible in every theme. */
export function Bone({ className }: { className?: string }) {
  return <div className={cn("rounded-xl bg-[var(--color-muted)]/15", className)} />;
}

export function SkeletonPage({
  children,
  narrow,
}: {
  children: React.ReactNode;
  narrow?: boolean;
}) {
  return (
    <div
      className={cn("space-y-8 animate-pulse", narrow && "mx-auto max-w-2xl")}
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">Loading…</span>
      {children}
    </div>
  );
}

export function SkeletonList({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Bone className="h-10 w-10 rounded-full" />
          <Bone className="h-4 flex-1" />
          <Bone className="h-4 w-12" />
        </div>
      ))}
    </div>
  );
}
