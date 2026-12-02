import { redirect } from "next/navigation";
import { createFamilyAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { readJoinTokenCookie } from "@/lib/join";
import { getActiveFamilyId, requireUser } from "@/lib/session";

export const metadata = { title: "Create your group" };

export default async function OnboardingPage() {
  const session = await requireUser();
  const familyId = await getActiveFamilyId(session.user.id);
  if (familyId) redirect("/dashboard");

  const joinToken = await readJoinTokenCookie();
  if (joinToken) redirect(`/join/${joinToken}`);

  return (
    <main className="min-h-dvh hero-atmosphere relative flex items-center justify-center px-4 py-12">
      <div className="absolute inset-0 arcade-grid opacity-40 pointer-events-none" />
      <div className="relative w-full max-w-lg">
        <p className="font-[family-name:var(--font-display)] text-3xl neon-text">
          Jogo
        </p>
        <h1 className="mt-6 font-[family-name:var(--font-display)] text-4xl text-[var(--color-ink)]">
          Create your group
        </h1>
        <p className="mt-2 text-[var(--color-muted)] mb-8">
          Name the crew — family, friends, work, whatever — then start logging
          wins. You can add more groups later in Settings. Have a join link?
          Open it instead of creating a new group.
        </p>

        <form
          action={createFamilyAction}
          className="neon-panel rounded-3xl p-6 space-y-4"
        >
          <div>
            <Label htmlFor="name">Group name</Label>
            <Input
              id="name"
              name="name"
              placeholder="Friday Night Crew"
              required
            />
          </div>
          <div>
            <Label htmlFor="ownerDisplayName">Your display name</Label>
            <Input
              id="ownerDisplayName"
              name="ownerDisplayName"
              defaultValue={session.user.name}
              required
            />
          </div>
          <Button type="submit" className="w-full" size="lg">
            Continue
          </Button>
        </form>
      </div>
    </main>
  );
}
