import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { getMysqlConfig } from "../src/lib/db-config";

const adapter = new PrismaMariaDb(getMysqlConfig());
const prisma = new PrismaClient({ adapter });

const games = [
  {
    name: "Uno",
    category: "Card game",
    description: "Classic shedding card game — race to empty your hand.",
    minPlayers: 2,
    maxPlayers: 10,
  },
  {
    name: "Monopoly",
    category: "Board game",
    description: "Buy properties, collect rent, and bankrupt the family.",
    minPlayers: 2,
    maxPlayers: 8,
  },
  {
    name: "Catan",
    category: "Board game",
    description: "Trade, build, and settle the island of Catan.",
    minPlayers: 3,
    maxPlayers: 4,
  },
  {
    name: "Chess",
    category: "Board game",
    description: "The timeless game of kings and tactics.",
    minPlayers: 2,
    maxPlayers: 2,
  },
  {
    name: "Checkers",
    category: "Board game",
    description: "Jump your way across the board.",
    minPlayers: 2,
    maxPlayers: 2,
  },
  {
    name: "Scrabble",
    category: "Board game",
    description: "Score big with clever word play.",
    minPlayers: 2,
    maxPlayers: 4,
  },
  {
    name: "Ticket to Ride",
    category: "Board game",
    description: "Claim railway routes across the map.",
    minPlayers: 2,
    maxPlayers: 5,
  },
  {
    name: "Codenames",
    category: "Party game",
    description: "Give one-word clues to find your team's agents.",
    minPlayers: 4,
    maxPlayers: 8,
  },
  {
    name: "Exploding Kittens",
    category: "Card game",
    description: "A cat-fueled game of chance and sabotage.",
    minPlayers: 2,
    maxPlayers: 5,
  },
  {
    name: "Mario Kart",
    category: "Video game",
    description: "Race, blue shell, and celebrate (or rage) together.",
    minPlayers: 2,
    maxPlayers: 4,
  },
  {
    name: "Just Dance",
    category: "Video game",
    description: "Follow the moves and outscore the family.",
    minPlayers: 1,
    maxPlayers: 6,
  },
  {
    name: "Connect Four",
    category: "Board game",
    description: "Drop discs and get four in a row.",
    minPlayers: 2,
    maxPlayers: 2,
  },
];

function normalize(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

async function main() {
  for (const game of games) {
    await prisma.game.upsert({
      where: { nameNormalized: normalize(game.name) },
      update: {
        name: game.name,
        category: game.category,
        description: game.description,
        minPlayers: game.minPlayers,
        maxPlayers: game.maxPlayers,
      },
      create: {
        name: game.name,
        nameNormalized: normalize(game.name),
        category: game.category,
        description: game.description,
        minPlayers: game.minPlayers,
        maxPlayers: game.maxPlayers,
      },
    });
  }

  console.log(`Seeded ${games.length} games.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
