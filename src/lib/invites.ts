import "server-only";

import { sendGroupInviteEmail } from "@/lib/email";
import { withinLimit } from "@/lib/limits";

/**
 * - unconfirmed: the sender hasn't confirmed their own email yet
 * - limited: this sender, group or address has had enough invites for today
 */
export type InviteOutcome = "sent" | "failed" | "unconfirmed" | "limited";

/** Email an invite, if this person may send one now. Never throws. */
export async function sendInvite(input: {
  sender: { id: string; name: string; emailVerified: boolean };
  group: { id: string; name: string };
  memberName: string;
  to: string;
}): Promise<InviteOutcome> {
  const { sender, group, memberName, to } = input;
  if (!sender.emailVerified) return "unconfirmed";
  try {
    const allowed =
      (await withinLimit("inviteRecipient", to)) &&
      (await withinLimit("inviteAccount", sender.id)) &&
      (await withinLimit("inviteGroup", group.id));
    if (!allowed) return "limited";
    const sent = await sendGroupInviteEmail({
      to,
      groupName: group.name,
      memberName,
      inviterName: sender.name || "A group member",
    });
    return sent.skipped ? "failed" : "sent";
  } catch (error) {
    console.error("[invite-email]", error);
    return "failed";
  }
}
