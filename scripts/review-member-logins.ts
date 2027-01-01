/**
 * Two things 0.32.0 prevents from now on, but doesn't change for the past.
 *
 *   npx tsx scripts/review-member-logins.ts          # lists them, changes nothing
 *   npx tsx scripts/review-member-logins.ts --apply  # does step 1 only
 *
 * Uses DATABASE_URL from .env.
 * 1. Former players with no login whose email or card username was kept, and
 *    whose email has no account. Most deleted their account; someone invited
 *    and retired before joining looks the same. --apply clears both fields.
 * 2. Players linked to an account that never confirmed its email. Check these
 *    by hand: they may be the right person, or someone using their address.
 */
import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { getMysqlConfig } from "../src/lib/db-config";

async function main() {
  const apply = process.argv.includes("--apply");
  const prisma = new PrismaClient({ adapter: new PrismaMariaDb(getMysqlConfig()) });
  const select = {
    id: true,
    displayName: true,
    email: true,
    publicUsername: true,
    group: { select: { name: true } },
  } as const;

  const former = await prisma.member.findMany({
    where: {
      userId: null,
      retiredAt: { not: null },
      OR: [{ email: { not: null } }, { publicUsername: { not: null } }],
    },
    select,
  });
  const accounts = await prisma.user.findMany({
    where: { email: { in: former.flatMap((m) => (m.email ? [m.email] : [])) } },
    select: { email: true },
  });
  const known = new Set(accounts.map((a) => a.email.toLowerCase()));
  const leftover = former.filter((m) => !m.email || !known.has(m.email.toLowerCase()));

  console.log(`1. Former players with leftover details: ${leftover.length}`);
  for (const m of leftover) {
    console.log(`   ${m.group.name}: ${m.displayName} · ${m.email ?? "-"} · @${m.publicUsername ?? "-"}`);
  }
  if (apply && leftover.length > 0) {
    const { count } = await prisma.member.updateMany({
      where: { id: { in: leftover.map((m) => m.id) }, userId: null },
      data: { email: null, publicUsername: null, publicProfile: false },
    });
    console.log(`   Cleared ${count}.`);
  }

  const unconfirmed = await prisma.member.findMany({
    where: { user: { emailVerified: false } },
    select: { ...select, user: { select: { email: true } } },
  });
  console.log(`2. Players linked to an unconfirmed account: ${unconfirmed.length}`);
  for (const m of unconfirmed) {
    console.log(`   ${m.group.name}: ${m.displayName} · ${m.user?.email}`);
  }
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
