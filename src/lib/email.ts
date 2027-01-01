type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text?: string;
};

/**
 * Env values can arrive wrapped in quotes (e.g. `KEY="abc"` in an env file that
 * a container runtime doesn't unquote). Trim whitespace and matching quotes so
 * the Brevo key and sender are never sent with literal quote characters.
 */
function cleanEnv(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  let cleaned = value.trim();
  if (cleaned.length >= 2 && /^(["'])[\s\S]*\1$/.test(cleaned)) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned || undefined;
}

function getBrevoKey(): string | undefined {
  return cleanEnv(process.env.BREVO_API_KEY);
}

function getSender(): { name?: string; email: string } | null {
  const mailFrom = cleanEnv(process.env.MAIL_FROM_EMAIL);
  if (mailFrom) {
    return {
      email: mailFrom,
      name: cleanEnv(process.env.MAIL_FROM_NAME),
    };
  }

  const fromRaw = cleanEnv(process.env.EMAIL_FROM);
  if (!fromRaw) return null;

  const match = fromRaw.match(/^(.*)<([^>]+)>$/);
  if (match) {
    return {
      name: match[1]!.trim().replace(/^"|"$/g, "") || undefined,
      email: match[2]!.trim(),
    };
  }
  return { email: fromRaw.trim() };
}

export function isEmailConfigured() {
  return Boolean(getBrevoKey() && getSender());
}

export async function sendEmail({ to, subject, html, text }: SendEmailInput) {
  const apiKey = getBrevoKey();
  const sender = getSender();

  if (!apiKey || !sender) {
    // An error, not a warning: without Brevo settings no confirmation or reset
    // email goes out, so this needs to stand out in the server logs.
    console.error(
      "[email] Brevo not configured (set BREVO_API_KEY and MAIL_FROM_EMAIL) — skipped:",
      subject,
      "→",
      to,
    );
    return { skipped: true as const };
  }

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender,
      to: [{ email: to }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Brevo email failed (${res.status}): ${body}`);
  }

  return { skipped: false as const };
}

export async function sendPasswordResetEmail(to: string, url: string) {
  return sendEmail({
    to,
    subject: "Reset your Jogo password",
    text: `Reset your password: ${url}`,
    html: `
      <div style="font-family: sans-serif; line-height: 1.5;">
        <h1 style="margin-bottom: 8px;">Reset your password</h1>
        <p>We got a request to reset your Jogo password.</p>
        <p><a href="${url}" style="display:inline-block;padding:12px 18px;background:#0f766e;color:#fff;text-decoration:none;border-radius:8px;">Choose a new password</a></p>
        <p style="color:#666;font-size:13px;">If you didn’t ask for this, you can ignore this email.</p>
      </div>
    `,
  });
}

export async function sendVerificationEmail(to: string, url: string) {
  return sendEmail({
    to,
    subject: "Confirm your email for Jogo",
    text: `Confirm your email address: ${url}`,
    html: `
      <div style="font-family: sans-serif; line-height: 1.5;">
        <h1 style="margin-bottom: 8px;">Confirm your email</h1>
        <p>Confirm this address so Jogo can add you to the groups you were invited to.</p>
        <p><a href="${url}" style="display:inline-block;padding:12px 18px;background:#0f766e;color:#fff;text-decoration:none;border-radius:8px;">Confirm email</a></p>
        <p style="color:#666;font-size:13px;">The link works for 24 hours. If you didn’t create a Jogo account, you can ignore this email.</p>
      </div>
    `,
  });
}

export async function sendGroupInviteEmail(input: {
  to: string;
  groupName: string;
  memberName: string;
  inviterName: string;
}) {
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? process.env.BETTER_AUTH_URL ?? "";
  const signupUrl = `${appUrl.replace(/\/$/, "")}/signup`;
  const groupName = plainName(input.groupName);
  const memberName = plainName(input.memberName);
  const inviterName = plainName(input.inviterName);

  return sendEmail({
    to: input.to,
    subject: `You're invited to ${groupName} on Jogo`,
    text: `${inviterName} added you to ${groupName} on Jogo as ${memberName}. Sign up with this email to join: ${signupUrl}`,
    html: `
      <div style="font-family: sans-serif; line-height: 1.5;">
        <h1 style="margin-bottom: 8px;">You're on the roster</h1>
        <p><strong>${escapeHtml(inviterName)}</strong> added <strong>${escapeHtml(memberName)}</strong> to <strong>${escapeHtml(groupName)}</strong> on Jogo.</p>
        <p>Create an account with <strong>${escapeHtml(input.to)}</strong> to see the group's games and stats.</p>
        <p><a href="${signupUrl}" style="display:inline-block;padding:12px 18px;background:#0f766e;color:#fff;text-decoration:none;border-radius:8px;">Join Jogo</a></p>
      </div>
    `,
  });
}

/**
 * A name someone typed, for an email to a stranger: one short line that mail
 * apps won't turn into a link.
 */
export function plainName(value: string) {
  return value
    .replace(/\s+/g, " ")
    .replace(/:\/\//g, " ")
    .replace(/([.@])(?=[^\s.])/g, "$1 ")
    .trim()
    .slice(0, 60);
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendRatePlayEmail(input: {
  to: string;
  playerName: string;
  recorderName: string;
  gameName: string;
  result: string | null;
  /** Link for each score 1–10, in order. */
  ratingUrls: string[];
  currentAverage: string | null;
  ratedCount: number;
  unsubscribeUrl: string;
}) {
  const game = escapeHtml(input.gameName);
  const recorder = escapeHtml(input.recorderName);
  const player = escapeHtml(input.playerName);
  const result = input.result ? escapeHtml(input.result) : null;
  const sofar = input.currentAverage
    ? `Your rating so far: ${input.currentAverage} over ${input.ratedCount} game${input.ratedCount === 1 ? "" : "s"}.`
    : "You haven't rated this game yet.";

  const buttons = input.ratingUrls
    .map(
      (url, i) =>
        `<a href="${url}" style="display:inline-block;width:34px;padding:9px 0;margin:0 4px 8px 0;text-align:center;background:#0f766e;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;">${i + 1}</a>`,
    )
    .join("");

  return sendEmail({
    to: input.to,
    subject: `How was ${input.gameName}? Rate it 1–10`,
    text: [
      `Hi ${input.playerName}, ${input.recorderName} recorded ${input.gameName}${input.result ? ` (${input.result})` : ""}.`,
      `How much do you like ${input.gameName}? Rate it from 1 to 10:`,
      ...input.ratingUrls.map((url, i) => `${i + 1}: ${url}`),
      sofar,
      `Stop these emails: ${input.unsubscribeUrl}`,
    ].join("\n"),
    html: `
      <div style="font-family: sans-serif; line-height: 1.5;">
        <h1 style="margin-bottom: 8px;">How was ${game}?</h1>
        <p>Hi ${player}, <strong>${recorder}</strong> just recorded <strong>${game}</strong>${result ? ` · ${result}` : ""}.</p>
        <p>How much do you like ${game}? Tap a number from 1 (not for me) to 10 (all-time favourite):</p>
        <div>${buttons}</div>
        <p style="color:#666;font-size:13px;">${sofar} Skip it if you like: unrated games don't count.</p>
        <p style="color:#666;font-size:12px;"><a href="${input.unsubscribeUrl}" style="color:#666;">Stop rating emails</a></p>
      </div>
    `,
  });
}
