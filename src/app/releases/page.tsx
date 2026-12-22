import Link from "next/link";
import { RELEASES } from "@/lib/releases";
import { Logo } from "@/components/logo";

export const metadata = {
  title: "Releases",
  description: "What’s new in Jogo — release notes and updates.",
};

export default function ReleasesPage() {
  return (
    <main className="flex-1 hero-atmosphere relative px-4 py-12">
      <div className="absolute inset-0 arcade-grid opacity-40 pointer-events-none" />
      <div className="relative mx-auto max-w-2xl space-y-10">
        <header>
          <Link
            href="/"
            className="inline-block text-4xl"
          >
            <Logo />
          </Link>
          <h1 className="mt-6 font-[family-name:var(--font-display)] text-4xl tracking-tight">
            Releases
          </h1>
          <p className="mt-2 text-[var(--color-muted)]">
            Follow along with what shipped — from the start through today.
          </p>
        </header>

        <ol className="space-y-6">
          {RELEASES.map((release) => (
            <li
              key={release.version}
              className="neon-panel rounded-3xl p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--color-teal)]">
                  {release.version}
                </h2>
                <p className="text-sm text-[var(--color-muted)]">
                  {release.date}
                  {release.latestPatch && ` · includes ${release.latestPatch}`}
                </p>
              </div>
              <p className="mt-1 font-semibold text-[var(--color-ink)]">
                {release.title}
              </p>
              <ul className="mt-4 space-y-2 text-sm text-[var(--color-ink-soft)]">
                {release.highlights.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="text-[var(--color-teal)]">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>

        <p className="text-sm text-[var(--color-muted)]">
          <Link href="/" className="text-[var(--color-teal-deep)] font-medium">
            ← Back to home
          </Link>
        </p>
      </div>
    </main>
  );
}
