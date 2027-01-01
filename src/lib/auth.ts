import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { CLIENT_IP_HEADER } from "@/lib/client-ip";
import { prisma } from "@/lib/db";
import {
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "@/lib/email";
import { clearLimit, withinLimit } from "@/lib/limits";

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
    // Someone who just proved who they are shouldn't wait out old wrong tries.
    onPasswordReset: async ({ user }) => clearLimit("password", user.email),
    sendResetPassword: async ({ user, url }) => {
      void sendPasswordResetEmail(user.email, url).catch((error) => {
        console.error("[password-reset-email]", error);
      });
    },
  },
  // Soft gate: unverified accounts can still sign in, but they are not linked
  // to invited seats until they prove they own the email address.
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user, url }) => {
      void sendVerificationEmail(user.email, url).catch((error) => {
        console.error("[verification-email]", error);
      });
    },
    afterEmailVerification: async (user) => {
      await linkMemberships(user.id, user.email);
    },
  },
  advanced: { ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] } },
  // Counts live in the database so limits hold across server instances. These
  // are per address, so they leave room for a whole game night on one Wi-Fi;
  // password guessing is stopped per account, in hooks below.
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 15 * 60, max: 30 },
      "/sign-up/email": { window: 60 * 60, max: 20 },
      "/request-password-reset": { window: 60 * 60, max: 3 },
      "/send-verification-email": { window: 60 * 60, max: 10 },
    },
  },
  trustedOrigins: [
    appUrl,
    "https://jogo.usecaravela.app",
    "http://localhost:3000",
    "http://localhost:3001",
    "http://localhost:3010",
  ],
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/email") return;
      if (!(await withinLimit("password", String(ctx.body?.email ?? "")))) {
        throw new APIError("TOO_MANY_REQUESTS", {
          message: "Too many attempts. Wait 15 minutes, then try again.",
        });
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/sign-in/email" && ctx.context.newSession) {
        await clearLimit("password", ctx.context.newSession.user.email);
      }
    }),
  },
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
  },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
