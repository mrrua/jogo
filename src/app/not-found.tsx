import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-dvh hero-atmosphere relative flex items-center justify-center px-4 py-12">
      <div className="absolute inset-0 arcade-grid opacity-40 pointer-events-none" />
      <div className="relative w-full max-w-md neon-panel rounded-3xl p-6 space-y-4 text-center">
        <p className="stat-number text-6xl text-[var(--color-teal)]">404</p>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">
          That page isn’t on the table
        </h1>
        <p className="text-[var(--color-muted)]">
          The link may be old or mistyped.
        </p>
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-xl bg-[var(--color-teal)] px-5 font-bold text-[var(--color-on-primary)] shadow-[var(--glow-lime)]"
        >
          Back to Jogo
        </Link>
      </div>
    </main>
  );
}
