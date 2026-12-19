"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-message";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useFormAction } from "@/components/ui/use-form-action";
import { CONTACT_BODY_MAX, CONTACT_TOPICS } from "@/lib/contact";
import { sendContactMessageAction } from "@/lib/contact-actions";

export function ContactForm({
  signedInAs,
  initialTopic,
}: {
  signedInAs: { name: string; email: string } | null;
  initialTopic?: string;
}) {
  const [sent, setSent] = useState(false);
  const { onSubmit, pending, errorFor } = useFormAction(sendContactMessageAction, () =>
    setSent(true),
  );

  if (sent) {
    return (
      <div role="status" className="space-y-3">
        <h2 className="font-[family-name:var(--font-display)] text-2xl">Thanks, message sent!</h2>
        <p className="text-[var(--color-ink-soft)]">
          It&apos;s with Jogo&apos;s admins now. If it needs an answer, we&apos;ll reply by email to{" "}
          {signedInAs ? signedInAs.email : "the address you gave"}.
        </p>
        <Button type="button" variant="secondary" size="sm" onClick={() => setSent(false)}>
          Send another
        </Button>
      </div>
    );
  }

  const topic = CONTACT_TOPICS.some((t) => t.value === initialTopic) ? initialTopic : "";

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {signedInAs ? (
        <p className="text-sm text-[var(--color-muted)]">
          Sending as <span className="font-semibold text-[var(--color-ink)]">{signedInAs.name}</span>{" "}
          ({signedInAs.email}). Replies go to that email.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="contact-name">Your name</Label>
            <Input id="contact-name" name="name" maxLength={80} autoComplete="name" required />
            <FormError className="mt-2">{errorFor("name")}</FormError>
          </div>
          <div>
            <Label htmlFor="contact-email">Your email</Label>
            <Input
              id="contact-email"
              name="email"
              type="email"
              maxLength={191}
              autoComplete="email"
              required
            />
            <p className="mt-1 text-xs text-[var(--color-muted)]">Only so we can write back.</p>
            <FormError className="mt-2">{errorFor("email")}</FormError>
          </div>
        </div>
      )}

      <div>
        <Label htmlFor="contact-topic">What&apos;s it about?</Label>
        <select
          id="contact-topic"
          name="topic"
          defaultValue={topic}
          required
          className="w-full h-11 rounded-xl border border-[var(--color-field-border)] bg-[var(--color-sand-deep)] px-3 text-[var(--color-ink)] outline-none focus:border-[var(--color-teal)]"
        >
          <option value="" disabled>
            Pick one
          </option>
          {CONTACT_TOPICS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        <FormError className="mt-2">{errorFor("topic")}</FormError>
      </div>

      <div>
        <Label htmlFor="contact-body">Message</Label>
        <Textarea
          id="contact-body"
          name="body"
          rows={6}
          maxLength={CONTACT_BODY_MAX}
          placeholder="If something isn't working, say what you were doing and what happened."
          required
        />
        <FormError className="mt-2">{errorFor("body")}</FormError>
      </div>

      {/* Left empty by people; bots fill it in. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <FormError>{errorFor()}</FormError>
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send message"}
      </Button>
    </form>
  );
}
