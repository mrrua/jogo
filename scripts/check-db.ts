import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { getMysqlConfig } from "../src/lib/db-config";

async function main() {
  const cfg = getMysqlConfig();
  console.log(
    `host=${cfg.host} db=${cfg.database} user=${cfg.user} pass_len=${cfg.password.length}`,
  );
  const prisma = new PrismaClient({ adapter: new PrismaMariaDb(cfg) });
  console.log("games:", await prisma.game.count());
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
