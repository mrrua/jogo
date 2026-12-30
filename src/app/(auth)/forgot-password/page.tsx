"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { friendlyAuthError } from "@/lib/auth-errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/components/ui/form-message";
import { Logo } from "@/components/logo";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setMessage(null);

    try {
      const result = await authClient.requestPasswordReset({
        email,
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (result.error) {
        setError(friendlyAuthError("forgot", result.error));
        return;
      }
      setMessage(
        "If that email has a Jogo account, a reset link is on the way. Check your spam folder too.",
      );
    } catch {
      setError("Couldn’t reach Jogo. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="flex-1 hero-atmosphere relative flex items-center justify-center px-4 py-12">
      <div className="absolute inset-0 arcade-grid opacity-40 pointer-events-none" />
      <div className="relative w-full max-w-md">
        <Link
          href="/"
          className="inline-block text-4xl"
        >
          <Logo />
        </Link>
        <h1 className="mt-6 font-[family-name:var(--font-display)] text-3xl">
          Reset password
        </h1>
        <p className="mt-2 text-[var(--color-muted)] mb-8">
          We&apos;ll email you a link if an account exists.
        </p>
        <form onSubmit={onSubmit} className="neon-panel rounded-3xl p-6 space-y-4">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="username"
              inputMode="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <FormError>{error}</FormError>
          {message && (
            <p role="status" className="text-sm text-[var(--color-teal)] bg-[var(--color-teal)]/10 border border-[var(--color-teal)]/30 rounded-lg px-3 py-2">
              {message}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Sending…" : message ? "Send another link" : "Send reset link"}
          </Button>
          <p className="text-sm text-[var(--color-muted)]">
            No email after a few minutes? Check spam, make sure the address is the one you signed up with, then ask again. You can request up to 3 links an hour.
          </p>
          <p className="text-center text-sm text-[var(--color-muted)]">
            <Link href="/login" className="inline-flex min-h-11 items-center text-[var(--color-teal)] font-medium">
              Back to sign in
            </Link>
          </p>
        </form>
      </div>
    </main>
  );
}
