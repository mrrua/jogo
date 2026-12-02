import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { setJoinTokenCookie } from "@/lib/join";
import { getSession } from "@/lib/session";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ join?: string }>;
}) {
  const params = await searchParams;
  const joinToken = params.join?.trim() || null;
  if (joinToken) {
    await setJoinTokenCookie(joinToken);
  }

  const session = await getSession();
  if (session?.user) {
    redirect(joinToken ? `/join/${joinToken}` : "/dashboard");
  }

  return (
    <main className="min-h-dvh hero-atmosphere relative flex items-center justify-center px-4 py-12">
      <div className="absolute inset-0 arcade-grid opacity-40 pointer-events-none" />
      <div className="relative w-full max-w-md">
        <Link
          href="/"
          className="font-[family-name:var(--font-display)] text-3xl neon-text"
        >
          Jogo
        </Link>
        <h1 className="mt-6 font-[family-name:var(--font-display)] text-3xl text-[var(--color-ink)]">
          Welcome back
        </h1>
        <p className="mt-2 text-[var(--color-muted)] mb-8">
          {joinToken
            ? "Sign in to join the group from your invite link."
            : "Sign in to see who’s lighting up the scoreboard."}
        </p>
        <div className="neon-panel rounded-3xl p-6">
          <AuthForm mode="login" joinToken={joinToken} />
        </div>
      </div>
    </main>
  );
}
