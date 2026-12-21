"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

/** Asks a signed-in member with an unconfirmed email to confirm it. */
export function VerifyEmailBanner({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">(
    "idle",
  );

  async function resend() {
    setState("sending");
    try {
      const result = await authClient.sendVerificationEmail({
        email,
        callbackURL: "/dashboard",
      });
      setState(result.error ? "failed" : "sent");
    } catch {
      setState("failed");
    }
  }

  return (
    <div
      role="status"
      className="mb-6 flex flex-col gap-3 rounded-2xl border border-[var(--color-amber)]/50 bg-[var(--color-panel)] p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm text-[var(--color-ink)]">
        Confirm <strong>{email}</strong> so Jogo can add you to the groups you
        were invited to.{" "}
        {state === "sent" && "Check your inbox and spam folder."}
        {state === "failed" &&
          "Couldn’t send the email. Check your connection and try again."}
      </p>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={state === "sending" || state === "sent"}
        onClick={resend}
      >
        {state === "sending"
          ? "Sending…"
          : state === "sent"
            ? "Email sent"
            : "Resend confirmation"}
      </Button>
    </div>
  );
}
