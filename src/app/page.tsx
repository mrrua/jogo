import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";

export default async function LandingPage() {
  const session = await getSession();
  if (session?.user) {
    redirect("/dashboard");
  }
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  return (
    // The photo is always dark, so the light theme's dark text can't be used here.
    <main
      data-theme={theme === "light" ? "neon" : theme}
      className="relative min-h-dvh overflow-hidden bg-[var(--color-sand)] text-[var(--color-ink)]"
    >
      <div className="absolute inset-0">
        <Image
          src="/marketing/jogo-hero-gamenight.jpg"
          alt="Game night table with a glowing scoreboard on a phone"
          fill
          priority
          className="object-cover object-center"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#050514]/95 via-[#050514]/78 to-[#050514]/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050514] via-transparent to-[#050514]/45" />
      </div>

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

        <div className="flex flex-1 flex-col justify-center gap-8 py-16 max-w-xl animate-float-in">
          <div className="space-y-4">
            <h1 className="font-[family-name:var(--font-display)] text-5xl sm:text-7xl leading-[0.95] tracking-tight neon-text">
              Jogo
            </h1>
            <p className="text-lg sm:text-xl text-[var(--color-ink-soft)] max-w-md leading-relaxed">
              The scoreboard for your game nights. Record who played, who won,
              and watch rivalries stack up over time.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 animate-float-in [animation-delay:120ms]">
            <Link
              href="/signup"
              className="inline-flex h-12 items-center rounded-xl bg-[var(--color-teal)] px-6 text-base font-bold text-[var(--color-on-primary)] shadow-[var(--glow-lime)] hover:brightness-110 transition"
            >
              Start tracking free
            </Link>
          </div>
        </div>

        <p className="text-sm text-[var(--color-muted)] animate-float-in [animation-delay:220ms]">
          Group, friends, or work crew — one group scoreboard each.{" "}
          <Link href="/releases" className="text-[var(--color-teal)] font-medium">
            See what’s new →
          </Link>
        </p>
      </div>
    </main>
  );
}
