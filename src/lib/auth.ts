import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/db";
import { sendPasswordResetEmail } from "@/lib/email";

async function linkMemberships(userId: string, email: string) {
  const normalized = email.trim().toLowerCase();
  // Do not auto-relink retired / left members — they must rejoin via invite.
  const matches = await prisma.member.findMany({
    where: {
      email: normalized,
      userId: null,
      retiredAt: null,
    },
  });

  if (matches.length === 0) return;

  await prisma.member.updateMany({
    where: {
      email: normalized,
      userId: null,
      retiredAt: null,
    },
    data: { userId },
  });
}

const appUrl =
  process.env.BETTER_AUTH_URL ??
  process.env.NEXT_PUBLIC_APP_URL ??
  "http://localhost:3000";

export const auth = betterAuth({
  baseURL: appUrl,
  database: prismaAdapter(prisma, {
    provider: "mysql",
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    sendResetPassword: async ({ user, url }) => {
      void sendPasswordResetEmail(user.email, url).catch((error) => {
        console.error("[password-reset-email]", error);
      });
    },
  },
  trustedOrigins: [
    appUrl,
    "https://jogo.usecaravela.app",
    "http://localhost:3000",
    "http://localhost:3001",
    "http://localhost:3010",
  ],
  databaseHooks: {
    session: {
      create: {
        // A suspended account can't sign in (or get a session any other way).
        before: async (session) => {
          const user = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { bannedAt: true },
          });
          if (user?.bannedAt) {
            throw new APIError("FORBIDDEN", {
              message: "This account has been suspended. If you think that’s a mistake, use Contact at the bottom of the page.",
              code: "BANNED_USER",
            });
          }
        },
      },
    },
    user: {
      create: {
        after: async (user) => {
          await linkMemberships(user.id, user.email);
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
