"use client";

import { useState } from "react";
import {
  createJoinLinkAction,
  revokeJoinLinkAction,
} from "@/lib/actions";
import { JoinShare } from "@/components/members/join-share";
import { INVITE_LINK_TTL_DAYS } from "@/lib/join-constants";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-message";
import { useConfirm } from "@/components/ui/confirm";

export function JoinLinkPanel({
  initialToken,
  initialExpiresAt,
  appOrigin,
}: {
  initialToken: string | null;
  initialExpiresAt: string | null;
  appOrigin: string;
}) {
  const [token, setToken] = useState(initialToken);
  const [expiresAt, setExpiresAt] = useState(initialExpiresAt);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState(false);
  const [confirm, confirmDialog] = useConfirm();

  const origin =
    appOrigin ||
    (typeof window !== "undefined" ? window.location.origin : "");
  const url = token && origin ? `${origin}/join/${token}` : token ? `/join/${token}` : null;

  async function createLink() {
    if (
      token &&
      !(await confirm(
        "The link you already sent will stop working. Anyone who hasn’t joined yet will need the new one.",
        { title: "Replace the join link?", confirmLabel: "Replace link", danger: true },
      ))
    ) {
      return;
    }
    setPending(true);
    setError(null);
    setCopied(false);
    const result = await createJoinLinkAction().catch(() => ({
      error: "Couldn’t reach Jogo. Check your connection and try again.",
      token: undefined,
    }));
    setPending(false);
    if (result?.error) {
      setError(result.error);
      return;
    }
    if (result?.token) {
      setToken(result.token);
      const expires = new Date();
      expires.setDate(expires.getDate() + INVITE_LINK_TTL_DAYS);
      setExpiresAt(expires.toISOString());
    }
  }

  async function revokeLink() {
    if (
      !(await confirm(
        "The link you already sent will stop working, and no one new can join until you create another.",
        { title: "Turn off the join link?", confirmLabel: "Turn off link", danger: true },
      ))
    ) {
      return;
    }
    setPending(true);
    setError(null);
    setCopied(false);
    const result = await revokeJoinLinkAction().catch(() => ({
      error: "Couldn’t reach Jogo. Check your connection and try again.",
    }));
    setPending(false);
    if (result?.error) {
      setError(result.error);
      return;
    }
    setToken(null);
    setExpiresAt(null);
  }

  async function copyLink() {
    if (!url) return;
    const absolute =
      url.startsWith("http")
        ? url
        : `${window.location.origin}${url.startsWith("/") ? url : `/${url}`}`;
    try {
      await navigator.clipboard.writeText(absolute);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Couldn’t copy — select the link and copy manually.");
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-[family-name:var(--font-display)] text-2xl">
          Join link
        </h2>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Friends at the table can scan the code. For anyone else, send the
          link. Links expire after {INVITE_LINK_TTL_DAYS} days — create a new
          one anytime.
        </p>
      </div>

      {url ? (
        <div className="space-y-3">
          {token && <JoinShare token={token} origin={origin} />}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-sand-deep)] px-3 py-2.5 break-all text-sm">
            {url}
          </div>
          {expiresAt && (
            <p className="text-xs text-[var(--color-muted)]">
              Expires {new Date(expiresAt).toLocaleDateString()}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={copyLink} disabled={pending}>
              {copied ? "Copied" : "Copy link"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={createLink}
              disabled={pending}
            >
              {pending ? "Working…" : "Replace link"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={revokeLink}
              disabled={pending}
            >
              Turn off
            </Button>
          </div>
        </div>
      ) : (
        <Button type="button" onClick={createLink} disabled={pending}>
          {pending ? "Creating…" : "Create join link"}
        </Button>
      )}

      <FormError>{error}</FormError>
      {confirmDialog}
    </div>
  );
}
