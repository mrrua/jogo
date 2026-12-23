import Link from "next/link";
import { format, parseISO } from "date-fns";
import { RELEASES } from "@/lib/releases";
import { Logo } from "@/components/logo";
import { ArrowLeft, ChevronDown } from "@/components/ui/icons";

export const metadata = {
  title: "Releases",
  description: "What’s new in Jogo: release notes and updates.",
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
            What’s new in Jogo, newest first.
          </p>
        </header>

        <ol className="space-y-4">
          {RELEASES.map((release, i) => (
            <li key={release.version}>
              <details open={i === 0} className="group neon-panel rounded-3xl">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-3 rounded-3xl p-5 [&::-webkit-details-marker]:hidden">
                  <div className="min-w-0">
                    <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--color-teal)]">
                      {release.version}
                    </h2>
                    <span className="mt-1 block font-semibold text-[var(--color-ink)]">
                      {release.title}
                    </span>
                    <span className="mt-1 block text-sm text-[var(--color-muted)]">
                      {format(parseISO(release.date), "d MMM yyyy")}
                      {release.latestPatch && ` · includes ${release.latestPatch}`}
                    </span>
                  </div>
                  <ChevronDown className="mt-2 h-5 w-5 text-[var(--color-muted)] transition-transform group-open:rotate-180" />
                </summary>
                <ul className="list-disc space-y-2 px-5 pb-5 pl-10 text-sm text-[var(--color-ink-soft)] marker:text-[var(--color-teal)]">
                  {release.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ol>

        <p className="text-sm text-[var(--color-muted)]">
          <Link href="/" className="inline-flex min-h-11 items-center text-[var(--color-teal-deep)] font-medium">
            <ArrowLeft />Back to home
          </Link>
        </p>
      </div>
    </main>
  );
}
