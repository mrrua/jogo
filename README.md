# Jogo — Game Night Tracker

Track game nights, record winners, and surface friendly rivalries over time — for family, friends, work, or any group.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- Prisma + **MySQL** (MariaDB-compatible adapter)
- Better Auth (email + password)

## Setup

1. Create a MySQL database and user.
2. Copy env and set credentials:

```bash
cp .env.example .env
```

Set either:

```env
DATABASE_URL="mysql://user:password@127.0.0.1:3306/jogo"
```

or discrete `DATABASE_HOST` / `DATABASE_USER` / `DATABASE_PASSWORD` / `DATABASE_NAME`.

3. Install, migrate, seed, run:

```bash
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

If port 3000 is already in use, run `npm run dev -- -p 3010` and set `BETTER_AUTH_URL` / `NEXT_PUBLIC_APP_URL` to match.

## Groups

Create as many game night groups as you need (family, work, friends). Switch and rename them in Settings. Each group has its own members and scoreboard.

Owners can create a **join link** on the Members page. Anyone with the link can sign up or sign in and join the group. You can also add a member with an email invite; if that person later signs up (or signs in), they are linked automatically. Each member card has **Invite** (or **Resend**) until that person joins.

Someone joining by link can pick an existing player who has no login and no email, and keeps that player's history. Owners can merge two players who are the same person from the player's page.

**Permissions**
- Any signed-in member can **record** game results
- Recorders get a **15-minute grace window** to edit/delete their own entry; after that only owners can
- Owners / co-owners can always **edit** scores/outcomes and **delete** sessions
- Owners can promote linked members to **co-owners** (and demote them later)
- Primary owner can **transfer** ownership to a co-owner
- Members / co-owners can **leave** a group (become an ex-member: history kept, login unlinked; no auto-rejoin)
- The primary owner can’t leave without transferring ownership first
- The primary owner can **delete** the group from Settings, which removes its games, players and stats for everyone

## Recording games

Each game is recorded in one of five ways: **winner only**, **by score**, **by place**, **teams** (players split into teams; the winning team's players all win), or **co-op** (everyone vs. the game; won or lost together). Co-op games are kept out of wins, win %, streaks, head-to-head and ratings, and have their own co-op record instead.

An unfinished game is kept in the browser for 12 hours (everything but the photo). Each new game carries a one-time id (`clientRequestId`), so retrying a save that did go through opens that game instead of recording it twice.

**Skill** scores (shown as "Skill"; called ratings in the code) are Elo-style (start 1000, K = 32), replayed from the group's full history whenever they're shown, so edits and deletes are reflected immediately. Every pair of sides in a game counts as a head-to-head result; team games use each team's average rating. Players are "provisional" until 5 rated games.

**Score games** are "High score wins" or "Low score wins". The scores decide the winner; picking a winner by hand only breaks a tie for the best score. Games saved with the wrong winner before 0.10.0 can be fixed with:

```bash
npx tsx scripts/repair-score-winners.ts          # dry run: lists what would change
npx tsx scripts/repair-score-winners.ts --apply  # writes the fixes
```

**Import:** owners can import past games at `/history/import` from a CSV in the same format as the Reports export. An import can be previewed first and undone afterwards.

## Game ratings

Players rate how much they like a game, 1–10, once per play. A player's rating
of a game is the plain average of the plays they rated (unrated plays don't
count), and ratings stay personal: there is no combined group score. Ratings
belong to the person, not the group: a player with an account has one rating
per game, built from the plays they rated in every group they're in.

- Rate from a play's page in History (only players in that game see the picker).
- 15 minutes after a game is recorded (once Undo has passed), every other
  player with an email gets a "rate this game" email, unless they're a guest,
  retired, or opted out. The links use signed tokens (HMAC with
  `BETTER_AUTH_SECRET`), so no sign-in is needed. Opening a link never saves a
  rating by itself, because mail scanners open links; the player taps Save.
- What's waiting is stored on the game (`ratingEmailsAt`) and sent by the server
  once a minute (`src/instrumentation.ts`), so a restart doesn't lose it. Only a
  production server with an `https` app address sends.
- Opt out per account in Settings, or from the email's unsubscribe link.

## Editing and merging games

Games are one shared catalog, but each game is owned by the group that added it
(`Game.ownerGroupId`; existing games went to the group that played them most).

- Owners of the owning group can rename and edit a game from **Manage game** on
  its page. A rename also updates `gameNameSnapshot` on past plays. Unowned games
  can be edited by any group's owners, which claims them.
- Any group owner can merge their group's plays of a game into another game.
  Ratings move with the plays, other groups' plays stay put, and the emptied game
  is deleted if nobody else uses it and the group may edit it.
- The Games page suggests likely duplicates (`src/lib/game-similarity.ts`:
  punctuation/case/"The" ignored, plus a one- or two-letter typo).
- Unplayed games can be deleted.

## BoardGameGeek

`BGG_API_TOKEN` in `.env` (from boardgamegeek.com/applications) authorises
calls to the BGG XML API. It's used on the server only (`src/lib/bgg-core.ts`,
imported in app code through the server-only `src/lib/bgg.ts`). Without it,
Jogo hides BGG search and works as before. BGG's terms allow non-commercial
use only, and Jogo credits "Game data from BoardGameGeek" wherever it shows it.

- **Adding games:** search-as-you-type on the Games page and in Play's "Add a
  game". Picking a BGG game reuses the catalog game already linked to it (or an
  unlinked one with the same name), so `bggId` stays unique.
- **Linking:** owners of a game's group can link or unlink it from Manage game.
  Linking fills empty details (description, player counts) and BGG facts, never
  the name.
- **Box art** is downloaded once and served by Jogo from `DATA_DIR/game-art/`
  (`/api/game-art/…`): a 600px cover and a 200px thumbnail, WebP via sharp
  when available.
- **Refresh:** a linked game's BGG data is re-synced in the background when its
  page is opened and the data is over 30 days old (or never synced).
- **Play:** warns on player counts outside the game's range, and the first time
  a group plays a game BGG lists as cooperative, the mode starts on co-op.

Link existing games in bulk:

```bash
npx tsx scripts/link-bgg.ts          # dry run: suggested exact-name matches
npx tsx scripts/link-bgg.ts --apply  # link them
```

The script writes BGG data but not box art (it may not run where `DATA_DIR`
lives); each game's art is fetched on the server the first time its page opens.

## Email (Brevo)

Set in `.env`:

```env
BREVO_API_KEY="xkeysib-..."
EMAIL_FROM="Jogo <noreply@your-verified-domain.com>"
```

Used for password-reset emails and invite emails when a member is added with an address. Signup/signin still work if Brevo isn’t configured yet.

## Site admin (`/admin`)

Jogo is open to anyone, so site admins can step in across every group. List
admins by email in `.env`:

```env
ADMIN_EMAILS="you@example.com,friend@example.com"
```

Add your email and restart. An account only becomes an admin once it has
**confirmed that email**, with the link Jogo sends at sign-up. Admin rights can only be given here, never from
the website, and an admin can’t suspend or delete another admin (remove them
from the list first).

To everyone else `/admin` is a plain 404. Admins get an **Admin** link in
Settings (or open `/admin` directly). It has:

- **Overview**: accounts, groups and games recorded (total, last 7 and 30 days),
  the newest accounts, and recent admin activity.
- **Accounts**: search by name, email or card username. For each account:
  - take a public player card down (the player can’t turn it back on until
    allowed), or clear an offensive username so anyone can take it;
  - rename a player or the account;
  - sign out everywhere;
  - **suspend**: signed out everywhere and blocked from signing in, with an
    optional note; nothing is deleted and it can be lifted;
  - **delete**, with the same rules as deleting your own account (blocked while
    they’re primary owner of a group other people use).
- **Games**: the whole shared catalog, with filters for games not on
  BoardGameGeek, never played, and likely duplicates. Edit any game, unlink a
  wrong BGG match, delete a game nobody has played, or **merge** one into
  another, which moves every group’s plays and ratings and deletes the old one.
- **Groups**: search by name or owner email, see members and when they were last
  seen, rename, and **transfer ownership** to any current member with a login
  (the old owner stays a co-owner).
- **Messages**: what people send from the public **Contact** page (linked in
  the footer). It works signed out too, so people who can't sign in can still
  reach you, with a hidden spam trap and a limit of 3 messages an hour from one
  place (10 a day per account). Reply by email from the message, then mark it
  done. Open messages show as a count on the Admin badge and the Messages tab.
- **Log**: every admin change, with who made it and when. The admin’s email and
  the target’s name are copied in, so entries still read after either is deleted.

## Limits

Sign-in, sign-up, reset and contact limits are counted per visitor address;
wrong passwords are also counted per account, and invite emails per account,
group and recipient. Behind Cloudflare the address comes from
`cf-connecting-ip`, otherwise from the last public address in
`x-forwarded-for`. **/admin** shows the address Jogo sees for you. If it isn’t
your own, set `CLIENT_IP_SOURCE` to the header your host puts it in.

`cf-connecting-ip` can only be trusted if visitors can’t reach the server
without going through Cloudflare.

## Deploy on Caravela (`jogo.usecaravela.app`)

1. Set production URLs in `.env` (already prepared for this host):
   - `BETTER_AUTH_URL=https://jogo.usecaravela.app`
   - `NEXT_PUBLIC_APP_URL=https://jogo.usecaravela.app`
2. Ensure `DATABASE_URL` points at MySQL (reachable from Caravela).
3. Add `BREVO_API_KEY` + `EMAIL_FROM` for mail.
4. Deploy the project (Dockerfile included for container builds; app runs from `/opt/jogo`, not `/app`). On start, the container runs `prisma migrate deploy` then `node server.js`.
5. Set `DATA_DIR` (e.g. `/app/data`) and mount a persistent volume for highlight photos.
6. After deploy, open https://jogo.usecaravela.app and create an account.

Local testing while env points at Caravela: temporarily switch the two auth URLs back to `http://localhost:3010`.
