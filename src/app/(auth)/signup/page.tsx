import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getSession } from "@/lib/session";

export const metadata = { title: "Sign up" };

export default async function SignupPage() {
  const session = await getSession();
  if (session?.user) redirect("/dashboard");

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
          Create your account
        </h1>
        <p className="mt-2 text-[var(--color-muted)] mb-8">
          Invited by email? You&apos;ll join that family automatically.
        </p>
        <div className="neon-panel rounded-3xl p-6">
          <AuthForm mode="signup" />
        </div>
      </div>
    </main>
  );
}
