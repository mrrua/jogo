"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      setError("Missing reset token. Request a new link.");
      return;
    }
    setPending(true);
    setError(null);

    const result = await authClient.resetPassword({
      newPassword: password,
      token,
    });

    setPending(false);
    if (result.error) {
      setError(result.error.message ?? "Could not reset password.");
      return;
    }
    router.push("/login");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="neon-panel rounded-3xl p-6 space-y-4">
      <div>
        <Label htmlFor="password">New password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      {error && (
        <p className="text-sm text-[#ff8fa3] bg-[#ff2d55]/15 border border-[#ff2d55]/30 rounded-lg px-3 py-2">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={pending || !token}>
        {pending ? "Saving…" : "Update password"}
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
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
        <h1 className="mt-6 font-[family-name:var(--font-display)] text-3xl mb-8">
          Choose a new password
        </h1>
        <Suspense fallback={<p className="text-[var(--color-muted)]">Loading…</p>}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </main>
  );
}
