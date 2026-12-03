import { AppNav } from "@/components/app-nav";
import { prisma } from "@/lib/db";
import { requireFamilyAccess } from "@/lib/session";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { family, session } = await requireFamilyAccess();

  const memberships = await prisma.familyMember.findMany({
    where: { userId: session.user.id },
    include: { family: true },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="min-h-dvh bg-[var(--color-sand)] relative overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 arcade-grid opacity-30" />
      <div className="theme-bloom pointer-events-none fixed -top-32 right-[-20%] h-96 w-96 rounded-full bg-[var(--color-amber)]/15 blur-3xl" />
      <div className="theme-bloom pointer-events-none fixed bottom-0 left-[-15%] h-80 w-80 rounded-full bg-[var(--color-cyan)]/12 blur-3xl" />
      <div className="relative z-10">
        <AppNav
          groupName={family.name}
          groupId={family.id}
          groups={memberships.map((m) => ({
            familyId: m.familyId,
            name: m.family.name,
          }))}
        />
        <main className="mx-auto max-w-6xl px-4 py-6 pb-32 md:pb-10">
          {children}
        </main>
      </div>
    </div>
  );
}
