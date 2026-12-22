import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { setJoinTokenCookie } from "@/lib/join";
import { getSession } from "@/lib/session";
import { safeNextPath } from "@/lib/safe-path";
import { Logo } from "@/components/logo";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ join?: string; next?: string; reset?: string }>;
}) {
  const params = await searchParams;
  const joinToken = params.join?.trim() || null;
  const next = safeNextPath(params.next);
  if (joinToken) {
    await setJoinTokenCookie(joinToken);
  }

  const session = await getSession();
  if (session?.user) {
    redirect(joinToken ? `/join/${joinToken}` : (next ?? "/dashboard"));
  }

  return (
    <main className="flex-1 hero-atmosphere relative flex items-center justify-center px-4 py-12">
      <div className="absolute inset-0 arcade-grid opacity-40 pointer-events-none" />
      <div className="relative w-full max-w-md">
        <Link
          href="/"
          className="inline-block text-4xl"
        >
          <Logo />
        </Link>
        <h1 className="mt-6 font-[family-name:var(--font-display)] text-3xl text-[var(--color-ink)]">
          Welcome back
        </h1>
        <p className="mt-2 text-[var(--color-muted)] mb-8">
          {joinToken
            ? "Sign in to join the group from your invite link."
            : "Sign in to see who’s lighting up the scoreboard."}
        </p>
        {params.reset === "1" && (
          <p
            role="status"
            className="-mt-4 mb-6 rounded-xl border border-[var(--color-teal)]/40 bg-[var(--color-teal)]/10 px-3 py-2 text-sm"
          >
            Password updated. Sign in with your new password.
          </p>
        )}
        <div className="neon-panel rounded-3xl p-6">
          <AuthForm mode="login" joinToken={joinToken} next={next} />
        </div>
      </div>
    </main>
  );
}
