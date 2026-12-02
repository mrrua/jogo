"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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

    const result = await authClient.requestPasswordReset({
      email,
      redirectTo: `${window.location.origin}/reset-password`,
    });

    setPending(false);
    if (result.error) {
      setError(result.error.message ?? "Could not send reset email.");
      return;
    }
    setMessage("If that email exists, a reset link is on the way.");
  }

  return (
    <main className="min-h-dvh hero-atmosphere relative flex items-center justify-center px-4 py-12">
      <div className="absolute inset-0 arcade-grid opacity-40 pointer-events-none" />
      <div className="relative w-full max-w-md">
        <Link
          href="/"
          className="font-[family-name:var(--font-display)] text-3xl neon-text"
        >
          Jogo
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
          {error && (
            <p className="text-sm text-[#ff8fa3] bg-[#ff2d55]/15 border border-[#ff2d55]/30 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
          {message && (
            <p className="text-sm text-[var(--color-teal)] bg-[var(--color-teal)]/10 border border-[var(--color-teal)]/30 rounded-lg px-3 py-2">
              {message}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Sending…" : "Send reset link"}
          </Button>
          <p className="text-center text-sm text-[var(--color-muted)]">
            <Link href="/login" className="text-[var(--color-teal)] font-medium">
              Back to sign in
            </Link>
          </p>
        </form>
      </div>
    </main>
  );
}
