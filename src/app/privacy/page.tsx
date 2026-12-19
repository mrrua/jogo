import Link from "next/link";
import { ContactLink, LegalPage } from "@/components/legal/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata = {
  title: "Privacy Policy",
  description: "What Jogo stores about you, who can see it, and how to delete it.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={
        <p>
          Jogo keeps score for your game nights. This page explains, in plain words, what we store
          to do that, who can see it, and how to get it removed. The short version: we keep only
          what Jogo needs, we don&apos;t sell it, and there are no ads or trackers.
        </p>
      }
    >
      <section>
        <h2>Who runs Jogo</h2>
        <p>
          Jogo is run by {LEGAL.operator} (&ldquo;we&rdquo;). For anything about your data, email{" "}
          <ContactLink />.
        </p>
      </section>

      <section>
        <h2>What we store</h2>
        <ul>
          <li>
            <strong>Your account:</strong> your name, email address and when you joined. Your
            password is stored only as a secure hash, so nobody (including us) can read it.
          </li>
          <li>
            <strong>Sign-ins:</strong> for each device you&apos;re signed in on, its IP address, a
            description of the browser and device, and when it was last used. These go away when
            you sign out, or after 7 days without use.
          </li>
          <li>
            <strong>Your game nights:</strong> your groups, their members (names, avatar colours
            and, if added, email addresses), the games you play, results, scores, notes, photos,
            ratings and achievements.
          </li>
          <li>
            <strong>Your public player card,</strong> only if you turn it on: your username and the
            stats you choose to show.
          </li>
          <li>
            <strong>Your settings,</strong> such as your theme and whether you get rating emails.
          </li>
          <li>
            <strong>Admin records:</strong> if a Jogo admin acts on your account or content (for
            example to take down a card or suspend an account), we keep a record of what was done,
            when, and by whom.
          </li>
        </ul>
        <p>
          Some of this is added by other people. A group owner can add you as a player by name, and
          optionally by email, before you have an account. When you sign up with that email,
          you&apos;re linked to that player.
        </p>
      </section>

      <section>
        <h2>What we don&apos;t do</h2>
        <ul>
          <li>We don&apos;t sell or rent your data, or share it for advertising.</li>
          <li>We don&apos;t show ads.</li>
          <li>We don&apos;t use analytics, tracking scripts or third-party cookies.</li>
        </ul>
      </section>

      <section>
        <h2>Who can see what</h2>
        <ul>
          <li>
            <strong>Your group</strong> sees the group&apos;s players, games, results, notes and
            photos. Group owners also see members&apos; email addresses.
          </li>
          <li>
            <strong>Anyone with the link</strong> can see your public player card, if you turn it
            on. Cards ask search engines not to list them, and you can turn yours off at any time.
          </li>
          <li>
            <strong>Everyone on Jogo</strong> shares one catalog of games, so the names and
            descriptions of games you add can be seen by other groups.
          </li>
          <li>
            <strong>Jogo admins</strong> can see account details and group data when they need to,
            to keep Jogo running and safe (for example to deal with spam or abuse). Admin changes
            are logged.
          </li>
        </ul>
      </section>

      <section>
        <h2>Cookies and storage on your device</h2>
        <p>Jogo uses a few cookies of its own, all needed for it to work:</p>
        <ul>
          <li>a sign-in cookie, so you stay signed in;</li>
          <li>which group you were last looking at;</li>
          <li>your theme, and whether reports include guests.</li>
        </ul>
        <p>
          While you&apos;re recording a game, Jogo keeps the unfinished form in your browser for up
          to 12 hours, so a reload doesn&apos;t lose it. It never leaves your device until you save.
        </p>
      </section>

      <section>
        <h2>Services that help run Jogo</h2>
        <ul>
          <li>
            <strong>Hosting:</strong> Jogo, its database and your photos are stored with our hosting
            provider.
          </li>
          <li>
            <strong>Email:</strong> we use Brevo to send password-reset emails, group invites and
            &ldquo;rate this game&rdquo; emails. Brevo receives the email address and the message.
          </li>
          <li>
            <strong>BoardGameGeek:</strong> we look up game details and pictures on BoardGameGeek.
            We copy pictures to our own server, so your browser doesn&apos;t contact BoardGameGeek,
            and we never send them anything about you.
          </li>
        </ul>
        <p>These services only use your data to provide their service to us.</p>
      </section>

      <section>
        <h2>How long we keep it</h2>
        <p>We keep your data while you have an account. When you delete your account:</p>
        <ul>
          <li>your account, sign-ins and settings are deleted;</li>
          <li>groups that only you use are deleted with everything in them;</li>
          <li>
            in groups other people use, your player and their results stay, under the name that
            group gave you, so everyone else&apos;s history still adds up. That player is no longer
            linked to you, and the group&apos;s owner can rename it;
          </li>
          <li>admin records about your account are kept, so there&apos;s a record of what admins did.</li>
        </ul>
      </section>

      <section>
        <h2>Your choices</h2>
        <ul>
          <li>
            <strong>See and fix your details</strong> in <Link href="/settings">Settings</Link>.
          </li>
          <li>
            <strong>Download</strong> your group&apos;s games as a spreadsheet from Reports.
          </li>
          <li>
            <strong>Turn your public card off,</strong> or change what it shows, from your player
            page.
          </li>
          <li>
            <strong>Stop rating emails</strong> from Settings, or with the link in any of them.
          </li>
          <li>
            <strong>Delete your account</strong> at any time in Settings.
          </li>
        </ul>
        <p>
          Depending on where you live (for example in the EU or UK), you may also have the right to
          get a copy of your data, have it corrected or deleted, or object to how we use it, and to
          complain to your data protection authority. To ask for any of these, email{" "}
          <ContactLink />.
        </p>
      </section>

      <section>
        <h2>Children</h2>
        <p>
          You need to be at least {LEGAL.minimumAge} (or older, if your country requires it) to
          have a Jogo account. Families can add younger children to a group as players without an
          account; please use just a first name or nickname for them.
        </p>
      </section>

      <section>
        <h2>Changes to this policy</h2>
        <p>
          If we change this policy, we&apos;ll update the date at the top. Bigger changes will also
          be in the <Link href="/releases">release notes</Link>.
        </p>
      </section>
    </LegalPage>
  );
}
