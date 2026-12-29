import Link from "next/link";
import { ContactForm } from "@/components/contact/contact-form";
import { getSession } from "@/lib/session";
import { Logo } from "@/components/logo";

export const metadata = {
  title: "Contact",
  description: "Send a message to the people who run Jogo.",
};

type Props = { searchParams: Promise<{ topic?: string }> };

export default async function ContactPage({ searchParams }: Props) {
  const [session, { topic }] = await Promise.all([getSession().catch(() => null), searchParams]);
  const user = session?.user ? { name: session.user.name, email: session.user.email } : null;

  return (
    <main className="hero-atmosphere relative flex-1 px-4 py-12">
      <div className="absolute inset-0 arcade-grid opacity-40 pointer-events-none" />
      <div className="relative mx-auto max-w-xl space-y-6">
        <header>
          <Link href="/" className="inline-block text-4xl">
            <Logo />
          </Link>
          <h1 className="mt-6 font-[family-name:var(--font-display)] text-4xl tracking-tight">
            Contact
          </h1>
          <p className="mt-2 text-[var(--color-ink-soft)]">
            Got a question, found a bug, need help with your account, or want to report something?
            Send a message and Jogo&apos;s admins will take a look.
          </p>
        </header>
        <div className="neon-panel rounded-3xl p-5 sm:p-6">
          <ContactForm signedInAs={user} initialTopic={topic} />
        </div>
        <p className="text-sm text-[var(--color-ink-soft)]">
          Lots of things you can do yourself in{" "}
          <Link href="/settings" className="text-[var(--color-teal)] underline underline-offset-4 light:text-[var(--color-teal-deep)]">
            Settings
          </Link>
          , like changing your name or password, or deleting your account. Forgot your password?{" "}
          <Link
            href="/forgot-password"
            className="text-[var(--color-teal)] underline underline-offset-4 light:text-[var(--color-teal-deep)]"
          >
            Reset it here
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
