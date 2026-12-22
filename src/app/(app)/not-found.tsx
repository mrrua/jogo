import Link from "next/link";

/** Shown when a game, player, night or session doesn't exist in this group. */
export default function AppNotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center space-y-4">
      <p className="stat-number text-6xl text-[var(--color-teal)]">404</p>
      <h1 className="font-[family-name:var(--font-display)] text-3xl">
        Not in this group
      </h1>
      <p className="text-[var(--color-muted)]">
        It may have been deleted, or it belongs to another group. Switch groups
        from the menu at the top if you think it should be here.
      </p>
      <div className="flex justify-center gap-4 text-sm font-semibold">
        <Link href="/dashboard" className="inline-flex min-h-11 items-center text-[var(--color-teal)]">
          Home
        </Link>
        <Link href="/history" className="inline-flex min-h-11 items-center text-[var(--color-teal)]">
          History
        </Link>
      </div>
    </div>
  );
}
