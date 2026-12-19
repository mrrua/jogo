import Link from "next/link";
import { LEGAL } from "@/lib/legal";

/** Shell for the Privacy Policy and Terms: readable width, plain headings. */
export function LegalPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className="hero-atmosphere relative flex-1 px-4 py-12">
      <div className="absolute inset-0 arcade-grid opacity-40 pointer-events-none" />
      <article className="relative mx-auto max-w-2xl space-y-8">
        <header>
          <Link href="/" className="font-[family-name:var(--font-display)] text-3xl neon-text">
            Jogo
          </Link>
          <h1 className="mt-6 font-[family-name:var(--font-display)] text-4xl tracking-tight">
            {title}
          </h1>
          <p className="mt-2 text-sm text-[var(--color-muted)]">Last updated {LEGAL.lastUpdated}</p>
          <div className="mt-4 text-[var(--color-ink-soft)]">{intro}</div>
        </header>
        <div className="neon-panel rounded-3xl p-5 sm:p-8 space-y-8 leading-relaxed text-[var(--color-ink-soft)] [&_h2]:font-[family-name:var(--font-display)] [&_h2]:text-2xl [&_h2]:text-[var(--color-ink)] [&_h2]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5 [&_p+p]:mt-3 [&_p+ul]:mt-3 [&_ul+p]:mt-3 [&_strong]:text-[var(--color-ink)] [&_a]:text-[var(--color-teal)] [&_a]:underline [&_a]:underline-offset-4">
          {children}
        </div>
      </article>
    </main>
  );
}

export function ContactLink() {
  return <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>;
}
