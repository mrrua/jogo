import { redirect } from "next/navigation";
import { CreateGroupForm } from "@/components/settings/create-group-form";
import { findInviteByToken, readJoinTokenCookie } from "@/lib/join";
import { getActiveGroupId, requireUser } from "@/lib/session";

export const metadata = { title: "Create your group" };

export default async function OnboardingPage() {
  const session = await requireUser();
  const groupId = await getActiveGroupId(session.user.id);
  if (groupId) redirect("/dashboard");

  const joinToken = await readJoinTokenCookie();
  // An expired or revoked link mustn't stand between someone and their own group.
  if (joinToken && (await findInviteByToken(joinToken))) redirect(`/join/${joinToken}`);

  return (
    <main className="flex-1 hero-atmosphere relative flex items-center justify-center px-4 py-12">
      <div className="absolute inset-0 arcade-grid opacity-40 pointer-events-none" />
      <div className="relative w-full max-w-lg">
        <p className="font-[family-name:var(--font-display)] text-3xl neon-text">
          Jogo
        </p>
        <h1 className="mt-6 font-[family-name:var(--font-display)] text-4xl text-[var(--color-ink)]">
          Create your group
        </h1>
        <p className="mt-2 text-[var(--color-muted)] mb-8">
          Name the crew — group, friends, work, whatever — then start logging
          wins. You can add more groups later in Settings. Have a join link?
          Open it instead of creating a new group.
        </p>

        <CreateGroupForm defaultDisplayName={session.user.name} firstGroup />
      </div>
    </main>
  );
}
