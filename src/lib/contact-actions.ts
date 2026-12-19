"use server";

import { createHash } from "node:crypto";
import { subDays, subHours } from "date-fns";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { CONTACT_BODY_MAX, CONTACT_BODY_MIN, CONTACT_TOPICS } from "@/lib/contact";
import { getSession } from "@/lib/session";

type Result = { error?: string; field?: string; success?: string };

/** How many messages one IP (or one account) may send. */
const PER_IP_PER_HOUR = 3;
const PER_ACCOUNT_PER_DAY = 10;

const schema = z.object({
  topic: z.enum(CONTACT_TOPICS.map((t) => t.value) as [string, ...string[]]),
  body: z
    .string()
    .trim()
    .min(CONTACT_BODY_MIN, `Write at least ${CONTACT_BODY_MIN} characters.`)
    .max(CONTACT_BODY_MAX, `Keep it under ${CONTACT_BODY_MAX.toLocaleString()} characters.`),
});

const guestSchema = z.object({
  name: z.string().trim().min(1, "Tell us your name.").max(80, "Names can be up to 80 characters."),
  email: z.string().trim().toLowerCase().email("Enter an email we can reply to.").max(191),
});

/** Hashed, so we can count messages per place without keeping anyone's IP. */
async function ipHash() {
  const h = await headers();
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || "";
  if (!ip) return null;
  return createHash("sha256")
    .update(`${process.env.BETTER_AUTH_SECRET ?? "jogo"}:${ip}`)
    .digest("hex");
}

/** Send a message to Jogo's admins. Works signed in or out. */
export async function sendContactMessageAction(formData: FormData): Promise<Result> {
  // Bots fill in every field; people never see this one.
  if (String(formData.get("website") ?? "")) return { success: "sent" };

  const parsed = schema.safeParse({ topic: formData.get("topic"), body: formData.get("body") });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      error: issue?.path[0] === "topic" ? "Pick what it's about." : (issue?.message ?? "Check the form."),
      field: issue?.path[0] === "topic" ? "topic" : "body",
    };
  }

  const session = await getSession();
  let from: { userId: string | null; name: string; email: string };
  if (session?.user) {
    from = { userId: session.user.id, name: session.user.name, email: session.user.email };
  } else {
    const guest = guestSchema.safeParse({ name: formData.get("name"), email: formData.get("email") });
    if (!guest.success) {
      const issue = guest.error.issues[0];
      return { error: issue?.message ?? "Check the form.", field: String(issue?.path[0] ?? "") };
    }
    from = { userId: null, ...guest.data };
  }

  const hash = await ipHash();
  const [fromIp, fromAccount] = await Promise.all([
    hash
      ? prisma.contactMessage.count({ where: { ipHash: hash, createdAt: { gte: subHours(new Date(), 1) } } })
      : Promise.resolve(0),
    from.userId
      ? prisma.contactMessage.count({
          where: { userId: from.userId, createdAt: { gte: subDays(new Date(), 1) } },
        })
      : Promise.resolve(0),
  ]);
  if (fromIp >= PER_IP_PER_HOUR || fromAccount >= PER_ACCOUNT_PER_DAY) {
    return { error: "You've sent a few messages already. Try again a bit later." };
  }

  await prisma.contactMessage.create({
    data: {
      userId: from.userId,
      name: from.name.slice(0, 80),
      email: from.email,
      topic: parsed.data.topic,
      body: parsed.data.body,
      ipHash: hash,
    },
  });
  revalidatePath("/admin/messages");
  return { success: "sent" };
}
