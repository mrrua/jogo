import Link from "next/link";
import { SKILL_EXPLAINER, SKILL_SETTLING } from "@/lib/ratings";
import { ArrowRight } from "@/components/ui/icons";

export const metadata = { title: "How Jogo works" };

const SECTIONS: { id?: string; title: string; body: string[] }[] = [
  {
    title: "Groups",
    body: [
      "A group is one scoreboard: a game night crew, a work team, or friends. Each group keeps its own games, players and stats.",
      "Invite people by letting them scan the join code on Members, sending the link, or adding them to the roster by email. They see the group once they sign up and confirm that email. You can belong to several groups and switch between them in Settings.",
    ],
  },
  {
    title: "Recording a game",
    body: [
      "Tap Play, pick the game, tap who won, then save. Everyone is counted as playing until you change that. Record a past night by changing the time.",
      "Whoever recorded a game can edit it for 15 minutes. After that, owners and co-owners can still change it.",
      "Co-op games record whether the group beat the game. They don’t count toward wins or head-to-head stats.",
    ],
  },
  {
    id: "skill",
    title: "Skill and champions",
    body: [
      `${SKILL_EXPLAINER} ${SKILL_SETTLING}`,
      "The + or − beside a result is how much that game moved a player’s Skill. In Reports, it’s the change from their last game.",
      "Each game has a champion: the player with the highest Skill in that game, after at least 3 games. Ties share the title.",
    ],
  },
  {
    title: "Roles",
    body: [
      "Owners run the group and can transfer ownership. Co-owners manage members and edit any game. Members record games and edit their own.",
      "Retiring someone keeps them out of new games, but they can still sign in. To end that too, an owner can use Remove access on their page. Their results stay either way.",
    ],
  },
  {
    title: "History and reports",
    body: [
      "History lists every game, newest first. Reports has group stats, your own stats, and the all-time record book.",
      "Bring in past nights from a spreadsheet with Import on the History page. The example file shows the columns.",
    ],
  },
  {
    title: "Your account",
    body: [
      "Confirm your email address so Jogo can add you to the groups you were invited to. You can resend the confirmation from the banner at the top of any page.",
      "Forgot your password? Use Forgot password on the sign-in page. Reset links are limited to 3 an hour.",
    ],
  },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <header className="space-y-2">
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
          How Jogo works
        </h1>
        <p className="text-[var(--color-muted)]">
          The short version, for new members and anyone who forgot.
        </p>
        <p className="text-sm">
          <Link
            href="/releases"
            className="inline-flex min-h-11 items-center font-semibold text-[var(--color-teal)]"
          >
            See what’s new<ArrowRight />
          </Link>
        </p>
      </header>

      {SECTIONS.map((section) => (
        <section
          key={section.title}
          id={section.id}
          className="scroll-mt-20 neon-panel rounded-3xl p-5 sm:p-6 space-y-3"
        >
          <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--color-teal)]">
            {section.title}
          </h2>
          {section.body.map((paragraph) => (
            <p key={paragraph} className="text-[var(--color-ink-soft)]">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
    </div>
  );
}
