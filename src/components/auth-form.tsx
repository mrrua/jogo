"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signIn, signUp } from "@/lib/auth-client";
import { friendlyAuthError } from "@/lib/auth-errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordField } from "@/components/ui/password-field";
import { FormError } from "@/components/ui/form-message";

export function AuthForm({
  mode,
  joinToken,
  next,
}: {
  mode: "login" | "signup";
  joinToken?: string | null;
  /** A checked path inside Jogo to open after signing in. */
  next?: string | null;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const query = joinToken
    ? `?join=${encodeURIComponent(joinToken)}`
    : next
      ? `?next=${encodeURIComponent(next)}`
      : "";
  const afterAuth = joinToken ? `/join/${joinToken}` : (next ?? "/dashboard");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);

    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "");

    try {
      if (mode === "signup") {
        const result = await signUp.email({ name, email, password });
        if (result.error) {
          setError(friendlyAuthError(mode, result.error));
          setPending(false);
          return;
        }
      } else {
        const result = await signIn.email({ email, password });
        if (result.error) {
          setError(friendlyAuthError(mode, result.error));
          setPending(false);
          return;
        }
      }

      router.push(afterAuth);
      router.refresh();
    } catch {
      setError("Couldn’t reach Jogo. Check your connection and try again.");
      setPending(false);
    }
  }

  return (
    <form
      method="post"
      action={mode === "signup" ? `/signup${query}` : `/login${query}`}
      autoComplete="on"
      onSubmit={onSubmit}
      className="space-y-4"
    >
      {mode === "signup" && (
        <div>
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            name="name"
            type="text"
            required
            autoComplete="name"
            autoCapitalize="words"
          />
        </div>
      )}
      <div>
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          required
          // Password managers key off "username" more reliably than "email".
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
      </div>
      <PasswordField
        id="password"
        name="password"
        label="Password"
        required
        isNew={mode === "signup"}
      />

      <FormError>{error}</FormError>

      <Button type="submit" className="w-full" disabled={pending}>
        {pending
          ? "Please wait…"
          : mode === "signup"
            ? joinToken
              ? "Create account & join"
              : "Create account"
            : joinToken
              ? "Sign in & join"
              : "Sign in"}
      </Button>

      {mode === "login" && (
        <p className="text-center text-sm">
          <Link
            href="/forgot-password"
            className="inline-flex min-h-11 items-center text-[var(--color-teal)] font-medium"
          >
            Forgot password?
          </Link>
        </p>
      )}

      <p className="text-center text-sm text-[var(--color-muted)]">
        {mode === "signup" ? (
          <>
            Already have an account?{" "}
            <Link
              href={`/login${query}`}
              className="inline-flex min-h-11 items-center text-[var(--color-teal)] font-medium"
            >
              Sign in
            </Link>
          </>
        ) : (
          <>
            New to Jogo?{" "}
            <Link
              href={`/signup${query}`}
              className="inline-flex min-h-11 items-center text-[var(--color-teal)] font-medium"
            >
              Create an account
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
