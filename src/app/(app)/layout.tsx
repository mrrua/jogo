import { VERIFY_DISMISSED_COOKIE } from "@/lib/banner";
import { cookies } from "next/headers";
import { AppNav } from "@/components/app-nav";
import { countOpenMessages, isAdminEmail } from "@/lib/admin";
import { VerifyEmailBanner } from "@/components/verify-email-banner";
import { prisma } from "@/lib/db";
import { requireGroupAccess } from "@/lib/session";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { group, session } = await requireGroupAccess();

  const isAdmin = isAdminEmail(session.user.email);
  const openMessages = isAdmin ? await countOpenMessages().catch(() => 0) : 0;

  const memberships = await prisma.member.findMany({
    where: { userId: session.user.id },
    include: { group: true },
    orderBy: { createdAt: "asc" },
  });

  const showVerify =
    !session.user.emailVerified &&
    (await cookies()).get(VERIFY_DISMISSED_COOKIE)?.value !== session.session.id;
  const invited =
    showVerify &&
    (await prisma.member.count({
      where: { email: session.user.email.toLowerCase(), userId: null, retiredAt: null },
    })) > 0;

  return (
    // overflow-x-clip (not hidden) so this wrapper never becomes a scroll
    // container, which would stop the fixed bottom nav from staying pinned.
    <div className="flex-1 bg-[var(--color-sand)] relative overflow-x-clip">
      {/* Decorations live in one clipped, fixed layer so their off-screen
          parts can't widen the page on phones (which un-pins fixed bars). */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute inset-0 arcade-grid opacity-30" />
        <div className="theme-bloom absolute -top-32 right-[-20%] h-96 w-96 rounded-full bg-[var(--color-amber)]/15 blur-3xl" />
        <div className="theme-bloom absolute bottom-0 left-[-15%] h-80 w-80 rounded-full bg-[var(--color-cyan)]/12 blur-3xl" />
      </div>
      <div className="relative z-10">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--color-teal)] focus:px-4 focus:py-2 focus:font-semibold focus:text-[var(--color-on-primary)]"
        >
          Skip to content
        </a>
        <AppNav
          groupName={group.name}
          groupId={group.id}
          groups={memberships.map((m) => ({
            groupId: m.groupId,
            name: m.group.name,
          }))}
          isAdmin={isAdmin}
          openMessages={openMessages}
        />
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto max-w-6xl scroll-mt-14 px-4 py-6 pb-10 outline-none"
        >
          {showVerify && (
            <VerifyEmailBanner email={session.user.email} invited={invited} dismissible />
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
