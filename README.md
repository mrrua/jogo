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

Owners can create a **join link** on the Members page. Anyone with the link can sign up or sign in and join the group. You can also add a member with an email invite; if that person later signs up (or signs in), they are linked automatically.

**Permissions**
- Any signed-in member can **record** game results
- Recorders get a **15-minute grace window** to edit/delete their own entry; after that only owners can
- Owners / co-owners can always **edit** scores/outcomes and **delete** sessions
- Owners can promote linked members to **co-owners** (and demote them later)
- Primary owner can **transfer** ownership to a co-owner
- Members / co-owners can **leave** a group (become an ex-member: history kept, login unlinked; no auto-rejoin)
- The primary owner can’t leave without transferring ownership first

## Recording games

Each game is recorded in one of five ways: **winner only**, **by score**, **by place**, **teams** (players split into teams; the winning team's players all win), or **co-op** (everyone vs. the game; won or lost together). Co-op games are kept out of wins, win %, streaks, head-to-head and ratings, and have their own co-op record instead.

**Ratings** are Elo-style (start 1000, K = 32), replayed from the group's full history whenever they're shown, so edits and deletes are reflected immediately. Every pair of sides in a game counts as a head-to-head result; team games use each team's average rating. Players are "provisional" until 5 rated games.

**Score games** are "High score wins" or "Low score wins". The scores decide the winner; picking a winner by hand only breaks a tie for the best score. Games saved with the wrong winner before 0.10.0 can be fixed with:

```bash
npx tsx scripts/repair-score-winners.ts          # dry run: lists what would change
npx tsx scripts/repair-score-winners.ts --apply  # writes the fixes
```

**Import:** owners can import past games at `/history/import` from a CSV in the same format as the Reports export.

## Email (Brevo)

Set in `.env`:

```env
BREVO_API_KEY="xkeysib-..."
EMAIL_FROM="Jogo <noreply@your-verified-domain.com>"
```

Used for password-reset emails and invite emails when a member is added with an address. Signup/signin still work if Brevo isn’t configured yet.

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
