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

When adding a member, optionally attach their email. If that person later signs up (or signs in), they are automatically linked to the group and can view shared history and record games.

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
4. Deploy the project (Dockerfile included for container builds; app runs from `/opt/jogo`, not `/app`).
5. After deploy, open https://jogo.usecaravela.app and create an account.

Local testing while env points at Caravela: temporarily switch the two auth URLs back to `http://localhost:3010`.
