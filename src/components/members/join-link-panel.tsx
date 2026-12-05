"use client";

import { useState } from "react";
import {
  createJoinLinkAction,
  revokeJoinLinkAction,
} from "@/lib/actions";
import { INVITE_LINK_TTL_DAYS } from "@/lib/join-constants";
import { Button } from "@/components/ui/button";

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

  const origin =
    appOrigin ||
    (typeof window !== "undefined" ? window.location.origin : "");
  const url = token && origin ? `${origin}/join/${token}` : token ? `/join/${token}` : null;

  async function createLink() {
    setPending(true);
    setError(null);
    setCopied(false);
    const result = await createJoinLinkAction();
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
    setPending(true);
    setError(null);
    setCopied(false);
    const result = await revokeJoinLinkAction();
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
          Send this to friends so they can sign up or sign in and join this
          group. Links expire after {INVITE_LINK_TTL_DAYS} days — create a new
          one anytime.
        </p>
      </div>

      {url ? (
        <div className="space-y-3">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-sand-deep)] px-3 py-2.5 break-all text-sm">
            {url}
          </div>
          {expiresAt && (
            <p className="text-xs text-[var(--color-muted)]">
              Expires {new Date(expiresAt).toLocaleDateString()}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={copyLink} disabled={pending}>
              {copied ? "Copied" : "Copy link"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={createLink}
              disabled={pending}
            >
              {pending ? "Working…" : "Regenerate"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={revokeLink}
              disabled={pending}
            >
              Revoke
            </Button>
          </div>
        </div>
      ) : (
        <Button type="button" onClick={createLink} disabled={pending}>
          {pending ? "Creating…" : "Create join link"}
        </Button>
      )}

      {error && (
        <p className="text-sm text-[#ff8fa3] bg-[#ff2d55]/15 border border-[#ff2d55]/30 rounded-lg px-3 py-2">
          {error}
        </p>
      )}
    </div>
  );
}
