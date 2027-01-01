import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata = {
  title: "Privacy",
  description: "What Jogo keeps about you, who can see it, and how to delete it.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy"
      intro={
        <p>
          Jogo is a little website for keeping score at game night, made by {LEGAL.operator}.
          Here&apos;s what it keeps about you, in plain English.
        </p>
      }
    >
      <section>
        <h2>The short version</h2>
        <p>
          No ads, no selling your data, no trackers. Jogo keeps what it needs to keep score, and
          you can delete your account whenever you like.
        </p>
      </section>

      <section>
        <h2>What Jogo keeps</h2>
        <ul>
          <li>
            <strong>Your account:</strong> your name and email. Your password is scrambled before
            it&apos;s saved, so nobody can read it, not even us.
          </li>
          <li>
            <strong>Where you&apos;re signed in:</strong> the device, browser and IP address, so you
            stay signed in. It&apos;s cleared when you sign out, or after a week without use.
          </li>
          <li>
            <strong>Your game nights:</strong> groups, players, games, results, scores, notes,
            photos and ratings.
          </li>
          <li>
            <strong>Your player card,</strong> if you share one: your username and the stats you
            pick.
          </li>
          <li>
            <strong>Your settings,</strong> like your theme and whether you get rating emails.
          </li>
          <li>
            <strong>Messages you send us</strong> from the <Link href="/contact">Contact</Link>{" "}
            page, with the name and email to reply to.
          </li>
        </ul>
        <p>
          Some of it comes from your friends: a group owner can add you as a player, by name or
          email, before you sign up. When you sign up with that email, that player becomes yours.
        </p>
      </section>

      <section>
        <h2>Who sees what</h2>
        <ul>
          <li>
            <strong>Your group</strong> sees its players, games, results, notes and photos. Group
            owners also see the emails of the players they add.
          </li>
          <li>
            <strong>Anyone with your card&apos;s link</strong> can see your player card, if you
            share it. Search engines are asked to skip it, and you can turn it off any time.
          </li>
          <li>
            <strong>People you send a picture to</strong> see what&apos;s on it. Anyone in your
            group can make a picture of a game night or a year, with players&apos; names and
            results.
          </li>
          <li>
            <strong>Everyone on Jogo</strong> shares one list of games, so a game you add can show
            up for other groups.
          </li>
          <li>
            <strong>Jogo&apos;s admins</strong> can look at accounts and groups when they need to,
            for example to deal with spam. If they change something, it&apos;s written down.
          </li>
        </ul>
      </section>

      <section>
        <h2>Cookies</h2>
        <p>
          Just the ones Jogo needs: one to keep you signed in, and a few to remember your group,
          theme and report settings. While you&apos;re recording a game, the unfinished form is
          kept in your browser for up to 12 hours so a reload doesn&apos;t lose it.
        </p>
      </section>

      <section>
        <h2>Who helps run it</h2>
        <ul>
          <li>A hosting company runs the server where Jogo and your photos live.</li>
          <li>
            Brevo sends Jogo&apos;s emails (password resets, invites, and &ldquo;how was the
            game?&rdquo;), so it gets your email address and the message.
          </li>
          <li>
            Game details and pictures come from BoardGameGeek. Jogo fetches them itself, so
            BoardGameGeek never hears about you.
          </li>
        </ul>
      </section>

      <section>
        <h2>Deleting your account</h2>
        <p>
          Do it any time in <Link href="/settings">Settings</Link>. Your account goes, and so do
          groups that only you use. In groups other people use, your past results stay (otherwise
          everyone else&apos;s scores would stop adding up) under your player&apos;s name, but your
          email and card username are removed from them, and the group owner can rename your
          player. Notes about what admins did are kept.
        </p>
      </section>

      <section>
        <h2>Things you can do yourself</h2>
        <ul>
          <li>Fix your name or password in <Link href="/settings">Settings</Link>.</li>
          <li>Download your group&apos;s games as a spreadsheet from Reports.</li>
          <li>Turn your player card off, or change what it shows, from your player page.</li>
          <li>Stop rating emails in Settings, or from the link in any of them.</li>
        </ul>
        <p>
          For anything else, like a question about your data or something you can&apos;t do
          yourself, send a message from the <Link href="/contact">Contact</Link> page.
        </p>
      </section>

      <section>
        <h2>Kids</h2>
        <p>
          You need to be {LEGAL.minimumAge} or older to have an account. Kids can still play: add
          them to your group as a player, with just a first name or nickname.
        </p>
      </section>

      <section>
        <h2>Changes</h2>
        <p>
          If this page changes, the date at the top will too, and anything big will be in the{" "}
          <Link href="/releases">release notes</Link>.
        </p>
      </section>
    </LegalPage>
  );
}
