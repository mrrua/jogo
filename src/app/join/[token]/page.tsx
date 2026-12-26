import type { Metadata } from "next";
import Link from "next/link";
import { JoinGroupButton } from "@/components/members/join-group-button";
import { SignOutButton } from "@/components/sign-out-button";
import { VerifyEmailBanner } from "@/components/verify-email-banner";
import { findInviteByToken, getJoinOptions } from "@/lib/join";
import { declineJoinInviteAction } from "@/lib/actions";
import { getSession } from "@/lib/session";
import { ArrowRight } from "@/components/ui/icons";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const invite = await findInviteByToken(token);
  if (!invite) return { title: "Join group", robots: { index: false } };
  const title = `Join ${invite.group.name} on Jogo`;
  const description = `You're invited to track game nights with ${invite.group.name}: winners, streaks, and rivalries.`;
  return {
    title,
    description,
    robots: { index: false },
    openGraph: { title, description },
    twitter: { title, description },
  };
}

export default async function JoinGroupPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const invite = await findInviteByToken(token);

  if (!invite) {
    return (
      <main className="flex-1 hero-atmosphere relative flex items-center justify-center px-4 py-12">
        <div className="absolute inset-0 arcade-grid opacity-40 pointer-events-none" />
        <div className="relative w-full max-w-md neon-panel rounded-3xl p-6 space-y-4">
          <h1 className="font-[family-name:var(--font-display)] text-3xl">
            Link unavailable
          </h1>
          <p className="text-[var(--color-muted)]">
            This join link is invalid, expired, or was revoked. Ask the group
            owner for a new one.
          </p>
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--color-teal)]"
          >
            Go to sign in<ArrowRight />
          </Link>
        </div>
      </main>
    );
  }

  const session = await getSession();
  const signupHref = `/signup?join=${encodeURIComponent(token)}`;
  const loginHref = `/login?join=${encodeURIComponent(token)}`;
  const options = session?.user
    ? await getJoinOptions(
        invite.group.id,
        session.user.id,
        session.user.emailVerified ? session.user.email : null,
      )
    : null;

  if (session?.user) {
    return (
      <main className="flex-1 hero-atmosphere relative flex items-center justify-center px-4 py-12">
        <div className="absolute inset-0 arcade-grid opacity-40 pointer-events-none" />
        <div className="relative w-full max-w-md neon-panel rounded-3xl p-6 space-y-5">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-[var(--color-cyan)] mb-2">
              Join group
            </p>
            <h1 className="font-[family-name:var(--font-display)] text-3xl">
              {invite.group.name}
            </h1>
            <p className="mt-2 text-[var(--color-muted)]">
              Signed in as {session.user.email}. Join this game night group to
              see shared history and record results.
            </p>
          </div>
          {session.user.emailVerified ? null : (
            <VerifyEmailBanner email={session.user.email} />
          )}
          <JoinGroupButton
            token={token}
            groupName={invite.group.name}
            known={options!.known}
            claimable={options!.claimable}
            defaultName={session.user.name}
          />
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
            <form action={declineJoinInviteAction}>
              <button
                type="submit"
                className="inline-flex min-h-11 w-full items-center justify-center text-sm font-semibold text-[var(--color-teal)]"
              >
                Not now
              </button>
            </form>
            <SignOutButton
              label="Use a different account"
              href={loginHref}
              variant="secondary"
            />
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 hero-atmosphere relative flex items-center justify-center px-4 py-12">
      <div className="absolute inset-0 arcade-grid opacity-40 pointer-events-none" />
      <div className="relative w-full max-w-md neon-panel rounded-3xl p-6 space-y-5">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-[var(--color-cyan)] mb-2">
            You’re invited
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl">
            {invite.group.name}
          </h1>
          <p className="mt-2 text-[var(--color-muted)]">
            Create an account or sign in to join this game night group.
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <Link
            href={signupHref}
            className="inline-flex h-12 items-center justify-center rounded-xl bg-[var(--color-teal)] px-6 text-base font-bold text-[var(--color-on-primary)] shadow-[var(--glow-lime)] hover:brightness-110 transition"
          >
            Sign up to join
          </Link>
          <Link
            href={loginHref}
            className="inline-flex h-12 items-center justify-center rounded-xl border border-[var(--color-cyan)]/50 bg-[var(--color-panel)]/60 px-6 text-base font-semibold text-[var(--color-ink)] hover:shadow-[var(--glow-cyan)] transition"
          >
            Sign in to join
          </Link>
        </div>
      </div>
    </main>
  );
}
