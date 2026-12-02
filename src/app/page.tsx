import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

export default async function LandingPage() {
  const session = await getSession();
  if (session?.user) {
    redirect("/dashboard");
  }

  return (
    <main className="relative min-h-dvh overflow-hidden hero-atmosphere">
      <div className="absolute inset-0 arcade-grid opacity-50 pointer-events-none" />
      <div className="absolute -top-24 right-[-10%] h-80 w-80 rounded-full bg-[var(--color-amber)]/20 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-[-10%] h-72 w-72 rounded-full bg-[var(--color-cyan)]/20 blur-3xl pointer-events-none" />

      <div className="relative mx-auto flex min-h-dvh max-w-6xl flex-col px-6 py-8">
        <header className="flex items-center justify-between">
          <p className="font-[family-name:var(--font-display)] text-3xl neon-text animate-neon-pulse">
            Jogo
          </p>
          <Link
            href="/login"
            className="text-sm font-semibold text-[var(--color-ink-soft)] hover:text-[var(--color-cyan)]"
          >
            Sign in
          </Link>
        </header>

        <div className="flex flex-1 flex-col justify-center gap-8 py-16 max-w-2xl">
          <div className="space-y-4 animate-float-in">
            <p className="text-sm font-bold uppercase tracking-[0.25em] text-[var(--color-amber)]">
              Family game night
            </p>
            <h1 className="font-[family-name:var(--font-display)] text-5xl sm:text-7xl leading-[0.95] tracking-tight neon-text">
              Jogo
            </h1>
            <p className="text-lg sm:text-xl text-[var(--color-ink-soft)] max-w-md leading-relaxed">
              Log every win. Crown the champs. See which games rule the house —
              and who owns the bragging rights.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 animate-float-in [animation-delay:120ms]">
            <Link
              href="/signup"
              className="inline-flex h-12 items-center rounded-xl bg-[var(--color-teal)] px-6 text-base font-bold text-[var(--color-on-primary)] shadow-[var(--glow-lime)] hover:brightness-110 transition"
            >
              Start your family
            </Link>
            <Link
              href="/login"
              className="inline-flex h-12 items-center rounded-xl border border-[var(--color-cyan)]/50 bg-[var(--color-panel)]/60 px-6 text-base font-semibold text-[var(--color-ink)] hover:shadow-[var(--glow-cyan)] transition"
            >
              Sign in
            </Link>
          </div>
        </div>

        <p className="text-sm text-[var(--color-muted)] animate-float-in [animation-delay:220ms]">
          Record a game in under a minute. Rivalries included.
        </p>
      </div>
    </main>
  );
}
