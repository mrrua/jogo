/** Why an invite email didn't go out, for the forms that send one. */
const INVITE_NOT_SENT = {
  failed: "The invite email didn’t send. Try Resend, or share a join link.",
  unconfirmed:
    "No invite was emailed, because your own email isn’t confirmed yet. Confirm it and tap Resend, or share a join link.",
  limited:
    "No invite was emailed, because too many have gone out today. Try again tomorrow, or share a join link.",
} as const;

/** What to tell the sender, or null when the invite went out or wasn't needed. */
export function inviteProblem(outcome: string | undefined): string | null {
  return outcome && outcome in INVITE_NOT_SENT
    ? INVITE_NOT_SENT[outcome as keyof typeof INVITE_NOT_SENT]
    : null;
}
