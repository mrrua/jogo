import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata = {
  title: "Terms",
  description: "Jogo's house rules.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms"
      intro={
        <p>
          Jogo is free and made for fun by {LEGAL.operator}. Using it means you&apos;re OK with
          these house rules and with how Jogo handles your data, explained on the{" "}
          <Link href="/privacy">Privacy</Link> page.
        </p>
      }
    >
      <section>
        <h2>Your account</h2>
        <ul>
          <li>You need to be {LEGAL.minimumAge} or older.</li>
          <li>Use your own email, and keep your password to yourself.</li>
          <li>One person per account.</li>
        </ul>
      </section>

      <section>
        <h2>Your stuff</h2>
        <p>
          The results, notes, photos and ratings you add are yours. Jogo just stores them and shows
          them to the people they&apos;re meant for: your group, or anyone with the link if you
          share your player card.
        </p>
        <ul>
          <li>Only add people who are happy to be added.</li>
          <li>Only upload photos that are yours to share.</li>
          <li>
            The list of games is shared by everyone, so other groups&apos; owners and Jogo&apos;s
            admins may tidy up games you add (fix a typo, merge a duplicate).
          </li>
        </ul>
      </section>

      <section>
        <h2>Be a good sport</h2>
        <p>Please don&apos;t:</p>
        <ul>
          <li>use names, usernames, photos or notes that are hateful, nasty or explicit;</li>
          <li>pretend to be someone else;</li>
          <li>spam, make fake accounts, or use bots;</li>
          <li>try to get into other people&apos;s accounts, or break Jogo;</li>
          <li>do anything illegal.</li>
        </ul>
      </section>

      <section>
        <h2>If someone isn&apos;t</h2>
        <p>
          Jogo&apos;s admins can remove things, take player cards down, clear usernames, and
          suspend or delete accounts. We&apos;ll try to keep everyone else&apos;s game history
          intact when we do. Seen something that breaks these rules, or think we got it wrong?{" "}
          <Link href="/contact?topic=report">Let us know</Link>.
        </p>
      </section>

      <section>
        <h2>Game info</h2>
        <p>
          Game details and pictures come from{" "}
          <a href="https://boardgamegeek.com" target="_blank" rel="noreferrer">
            BoardGameGeek
          </a>{" "}
          and belong to them and the games&apos; publishers.
        </p>
      </section>

      <section>
        <h2>No promises</h2>
        <p>
          Jogo is a free, for-fun project, offered as it is. It might be down sometimes, have bugs,
          or (we hope never) lose data, so download your games from Reports now and then if they
          matter to you. Jogo might change, or one day close; if it does, we&apos;ll try to warn
          you first so you can download your games. As far as the law allows, Jogo isn&apos;t
          responsible for losses from using it. None of this takes away rights you have by law.
        </p>
      </section>

      <section>
        <h2>Changes</h2>
        <p>
          If these rules change, the date at the top will too, and anything big will be in the{" "}
          <Link href="/releases">release notes</Link>. You can always delete your account in{" "}
          <Link href="/settings">Settings</Link> if you&apos;re not happy with a change.
        </p>
      </section>
    </LegalPage>
  );
}
