import Link from "next/link";
import { ContactLink, LegalPage } from "@/components/legal/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata = {
  title: "Terms of Use",
  description: "The rules for using Jogo.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Use"
      intro={
        <p>
          These are the rules for using Jogo. By creating an account or using Jogo, you agree to
          them. They sit alongside our <Link href="/privacy">Privacy Policy</Link>, which explains
          what we do with your data.
        </p>
      }
    >
      <section>
        <h2>About Jogo</h2>
        <p>
          Jogo is a free website for tracking game nights, run by {LEGAL.operator}{" "}
          (&ldquo;we&rdquo;). We may add, change or remove features as Jogo grows.
        </p>
      </section>

      <section>
        <h2>Your account</h2>
        <ul>
          <li>You need to be at least {LEGAL.minimumAge}, or older if your country requires it.</li>
          <li>Use an email address that&apos;s yours, and keep your password to yourself.</li>
          <li>One person per account. You&apos;re responsible for what happens under yours.</li>
          <li>Tell us at <ContactLink /> if you think someone else has got into your account.</li>
        </ul>
      </section>

      <section>
        <h2>What you add</h2>
        <p>
          Names, results, notes, photos, ratings and games you add stay yours. You let us store
          them and show them to the people they&apos;re meant for (your group, everyone on Jogo for
          games in the shared catalog, or anyone with the link if you share your player card), only
          to run Jogo.
        </p>
        <ul>
          <li>Only add people who are happy to be added, and use just a first name or nickname for children.</li>
          <li>Only upload photos you took or have permission to share.</li>
          <li>
            Games are one shared catalog, so names and details you add can be seen, corrected or
            merged by other groups&apos; owners and by Jogo admins.
          </li>
        </ul>
      </section>

      <section>
        <h2>Be a good sport</h2>
        <p>Don&apos;t use Jogo to:</p>
        <ul>
          <li>post names, usernames, photos or notes that are hateful, harassing, sexual or otherwise offensive;</li>
          <li>pretend to be someone else;</li>
          <li>send spam, create fake or bulk accounts, or use bots and scripts;</li>
          <li>try to get into other people&apos;s accounts or groups, or to break or overload Jogo;</li>
          <li>do anything illegal.</li>
        </ul>
      </section>

      <section>
        <h2>When rules are broken</h2>
        <p>
          To keep Jogo friendly, we may edit or remove content, take down player cards, clear
          usernames, fix or merge games, and suspend or delete accounts that break these terms. We
          keep a record of these actions. Where we reasonably can, we&apos;ll keep a group&apos;s
          history intact for everyone else in it.
        </p>
      </section>

      <section>
        <h2>Game information</h2>
        <p>
          Game details and pictures come from{" "}
          <a href="https://boardgamegeek.com" target="_blank" rel="noreferrer">
            BoardGameGeek
          </a>{" "}
          and belong to them and the games&apos; publishers. Game names are used only to identify
          the games you played.
        </p>
      </section>

      <section>
        <h2>Leaving, or Jogo closing</h2>
        <p>
          You can delete your account at any time in <Link href="/settings">Settings</Link>. If we
          ever decide to close Jogo, we&apos;ll try to give you notice so you can download your
          games from Reports first.
        </p>
      </section>

      <section>
        <h2>No guarantees</h2>
        <p>
          Jogo is provided free and &ldquo;as is&rdquo;. We work to keep it running and your data
          safe, but we can&apos;t promise it will always be available, error-free, or that data will
          never be lost. As far as the law allows, we aren&apos;t liable for indirect or
          consequential losses from using Jogo. Nothing here takes away rights you have by law.
        </p>
      </section>

      <section>
        <h2>Changes to these terms</h2>
        <p>
          If we change these terms, we&apos;ll update the date at the top, and bigger changes will
          be in the <Link href="/releases">release notes</Link>. If you keep using Jogo after a
          change, the new terms apply.
        </p>
      </section>

      <section>
        <h2>Law and contact</h2>
        <p>
          These terms are governed by the laws of {LEGAL.governingLaw}. Questions? Email{" "}
          <ContactLink />.
        </p>
      </section>
    </LegalPage>
  );
}
