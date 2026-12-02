import Link from "next/link";
import { cookies } from "next/headers";
import { SignOutButton } from "@/components/sign-out-button";
import { ThemePicker } from "@/components/theme-picker";
import { requireFamilyAccess } from "@/lib/session";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { session, family } = await requireFamilyAccess();
  const cookieStore = await cookies();
  const theme = parseTheme(cookieStore.get(THEME_COOKIE)?.value);

  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-[var(--color-cyan)] mb-2">
            Account
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
            Settings
          </h1>
          <p className="mt-2 text-[var(--color-muted)]">
            Signed in as {session.user.email}
          </p>
        </div>
        <SignOutButton />
      </header>

      <section className="neon-panel rounded-3xl p-5 sm:p-6">
        <ThemePicker initialTheme={theme} />
      </section>

      <section className="neon-panel rounded-3xl p-5 sm:p-6 space-y-3">
        <h2 className="font-[family-name:var(--font-display)] text-2xl">
          Family
        </h2>
        <p className="text-sm text-[var(--color-muted)]">
          Active family:{" "}
          <span className="text-[var(--color-ink)] font-medium">
            {family.name}
          </span>
        </p>
        <Link
          href="/family"
          className="inline-flex text-sm font-semibold text-[var(--color-teal)]"
        >
          Manage family →
        </Link>
      </section>
    </div>
  );
}
