"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/components/ui/form-message";
import { Logo } from "@/components/logo";

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  // The emailed link lands here with ?error= when it's used up or too old.
  const linkError = params.get("error");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);

    try {
      const result = await authClient.resetPassword({
        newPassword: password,
        token,
      });
      if (result.error) {
        setError(
          result.error.code === "INVALID_TOKEN"
            ? "This link has expired or was already used. Send yourself a new one below."
            : (result.error.message ?? "Couldn’t update your password."),
        );
        return;
      }
    } catch {
      setError("Couldn’t reach Jogo. Check your connection and try again.");
      return;
    } finally {
      setPending(false);
    }
    router.push("/login?reset=1");
    router.refresh();
  }

  if (!token || linkError) {
    return (
      <div role="alert" className="neon-panel space-y-4 rounded-3xl p-6">
        <p>
          {linkError
            ? "This reset link has expired or was already used."
            : "This reset link is incomplete. It may have been cut off when it was copied."}
        </p>
        <Link
          href="/forgot-password"
          className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[var(--color-teal)] px-4 text-sm font-bold text-[var(--color-on-primary)] shadow-[var(--glow-lime)]"
        >
          Send a new link
        </Link>
      </div>
    );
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
      <FormError>
        {error}
        {error?.includes("new one") && (
          <>
            {" "}
            <Link href="/forgot-password" className="font-semibold underline">
              Send a new link
            </Link>
          </>
        )}
      </FormError>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Saving…" : "Update password"}
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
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
