import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import { Logo } from "@/components/logo";
import { ArrowRight } from "@/components/ui/icons";

/** A sample standings table so visitors see what a group gets. */
function ExampleScoreboard() {
  const rows = [
    { name: "Ana", color: "#39ff14", wins: 14, skill: 1148 },
    { name: "Bo", color: "#ff2bd6", wins: 11, skill: 1093 },
    { name: "Cy", color: "#2de2e6", wins: 7, skill: 1041 },
  ];
  return (
    <figure
      aria-label="Sample standings for the Friday Night Crew group"
      className="neon-panel rounded-3xl p-5 max-w-md animate-float-in [animation-delay:200ms]"
    >
      <figcaption className="mb-4 font-[family-name:var(--font-display)] text-xl text-[var(--color-ink)]">
        Friday Night Crew
      </figcaption>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-[var(--color-muted)]">
            <th scope="col" className="pb-2 font-semibold">Player</th>
            <th scope="col" className="pb-2 text-right font-semibold">Wins</th>
            <th scope="col" className="pb-2 text-right font-semibold">Skill</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-divider)]">
          {rows.map((row) => (
            <tr key={row.name}>
              <th scope="row" className="py-3 pr-2 text-left font-normal">
                <span className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className="flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold text-[#050514]"
                    style={{ backgroundColor: row.color }}
                  >
                    {row.name.slice(0, 1)}
                  </span>
                  <span className="font-semibold text-[var(--color-ink)]">{row.name}</span>
                </span>
              </th>
              <td className="py-3 text-right tabular-nums text-[var(--color-ink)]">{row.wins}</td>
              <td className="py-3 text-right font-[family-name:var(--font-display)] text-lg tabular-nums text-[var(--color-teal)]">
                {row.skill.toLocaleString("en-GB")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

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
          <p className="inline-block text-4xl">
            <Logo className="animate-neon-pulse" />
          </p>
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--color-ink-soft)] hover:text-[var(--color-cyan)]"
          >
            Sign in
          </Link>
        </header>

        <div className="flex flex-1 flex-col justify-center gap-8 py-16 max-w-xl animate-float-in">
          <div className="space-y-4">
            <h1 className="font-[family-name:var(--font-display)] text-4xl sm:text-6xl leading-[1] tracking-tight neon-text">
              Know who really wins game night.
            </h1>
            <p className="text-lg sm:text-xl text-[var(--color-ink-soft)] max-w-md leading-relaxed">
              Record who played, who won, and what each game is worth to your
              group. Rivalries and champions build up over time.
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

          <ExampleScoreboard />
        </div>

        <p className="text-sm text-[var(--color-muted)] animate-float-in [animation-delay:220ms]">
          Family, friends or work crew: each group gets its own scoreboard.{" "}
          <Link href="/releases" className="text-[var(--color-teal)] font-medium">
            See what’s new<ArrowRight />
          </Link>
        </p>
      </div>
    </main>
  );
}
