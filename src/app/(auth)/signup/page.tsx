import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { setJoinTokenCookie } from "@/lib/join";
import { getSession } from "@/lib/session";
import { safeNextPath } from "@/lib/safe-path";
import { Logo } from "@/components/logo";

export const metadata = { title: "Sign up" };

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ join?: string; next?: string }>;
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
          Create your account
        </h1>
        <p className="mt-2 text-[var(--color-muted)] mb-8">
          {joinToken
            ? "You’ll join the group right after creating your account."
            : "Invited by email? Confirm your email after signing up and you’ll join that group."}
        </p>
        <div className="neon-panel rounded-3xl p-6">
          <AuthForm mode="signup" joinToken={joinToken} next={next} />
        </div>
        <p className="mt-4 text-sm text-[var(--color-muted)]">
          By signing up, you&apos;re OK with Jogo&apos;s{" "}
          <Link href="/terms" className="text-[var(--color-teal)] underline underline-offset-4">
            house rules
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-[var(--color-teal)] underline underline-offset-4">
            privacy notes
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
