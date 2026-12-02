type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text?: string;
};

function getSender(): { name?: string; email: string } | null {
  if (process.env.MAIL_FROM_EMAIL) {
    return {
      email: process.env.MAIL_FROM_EMAIL.trim(),
      name: process.env.MAIL_FROM_NAME?.trim() || undefined,
    };
  }

  const fromRaw = process.env.EMAIL_FROM;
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
  return Boolean(process.env.BREVO_API_KEY && getSender());
}

export async function sendEmail({ to, subject, html, text }: SendEmailInput) {
  const apiKey = process.env.BREVO_API_KEY;
  const sender = getSender();

  if (!apiKey || !sender) {
    console.warn(
      "[email] Brevo not fully configured — skipping send:",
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

export async function sendFamilyInviteEmail(input: {
  to: string;
  familyName: string;
  memberName: string;
  inviterName: string;
}) {
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? process.env.BETTER_AUTH_URL ?? "";
  const signupUrl = `${appUrl.replace(/\/$/, "")}/signup`;

  return sendEmail({
    to: input.to,
    subject: `You're invited to ${input.familyName} on Jogo`,
    text: `${input.inviterName} added you to ${input.familyName} on Jogo as ${input.memberName}. Sign up with this email to join: ${signupUrl}`,
    html: `
      <div style="font-family: sans-serif; line-height: 1.5;">
        <h1 style="margin-bottom: 8px;">You're on the roster</h1>
        <p><strong>${input.inviterName}</strong> added <strong>${input.memberName}</strong> to <strong>${input.familyName}</strong> on Jogo.</p>
        <p>Create an account with <strong>${input.to}</strong> to see the family's games and stats.</p>
        <p><a href="${signupUrl}" style="display:inline-block;padding:12px 18px;background:#0f766e;color:#fff;text-decoration:none;border-radius:8px;">Join Jogo</a></p>
      </div>
    `,
  });
}
