"use client";

import { useEffect, useState, useTransition } from "react";
import { LOAD_FAILED, attempt } from "@/lib/attempt";
import { FormError, FormSuccess } from "@/components/ui/form-message";
import { checkUsernameAction, savePublicCardAction } from "@/lib/profile-actions";
import {
  USERNAME_MAX,
  USERNAME_MIN,
  normalizeUsername,
  usernameProblem,
  type PublicCardSettings,
} from "@/lib/public-profile";
import { Check, Cross } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";

const SHOW_OPTIONS = [
  ["showSkill", "Skill and Skill chart"],
  ["showWinRate", "Win rate"],
  ["showFavourites", "Favorite games"],
  ["showRival", "Top rival (record only, shown by initials)"],
  ["showAchievements", "Achievements"],
] as const;

/** On your own player page: publish your card at /u/<username> and choose what it shows. */
export function ShareCardPanel({
  initial,
  origin,
}: {
  initial: PublicCardSettings;
  origin: string;
}) {
  const [settings, setSettings] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [pending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const username = normalizeUsername(settings.username);
  const [check, setCheck] = useState<{
    for: string;
    status: "available" | "yours" | "taken" | "invalid" | "failed";
    message?: string;
  } | null>(null);

  // Check availability once typing pauses.
  useEffect(() => {
    if (!username || username === saved.username) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const result = await attempt(
        () => checkUsernameAction(initial.memberId, username),
        LOAD_FAILED,
      );
      if (cancelled) return;
      setCheck(
        "error" in result
          ? { for: username, status: "failed" }
          : { for: username, ...result },
      );
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, saved.username, initial.memberId]);
  const status =
    !username || username === saved.username
      ? null
      : check?.for === username
        ? check
        : { for: username, status: "checking" as const };
  const blocked = status?.status === "taken" || status?.status === "invalid";
  const live = saved.enabled && saved.username;
  const url = `${origin}/u/${saved.username}`;
  const host = origin.replace(/^https?:\/\//, "");
  const dirty = JSON.stringify(settings) !== JSON.stringify(saved);

  function save(next: PublicCardSettings) {
    setError(null);
    setMessage(null);
    if (next.enabled) {
      const problem = usernameProblem(normalizeUsername(next.username));
      if (problem) {
        setError(problem);
        return;
      }
    }
    startTransition(async () => {
      const result = await attempt(() => savePublicCardAction(next));
      if ("error" in result) {
        setError(result.error);
        return;
      }
      const stored = { ...next, username: result.username ?? "" };
      setSettings(stored);
      setSaved(stored);
      setMessage(next.enabled ? "Your card is public." : "Your card is private.");
    });
  }

  async function shareLink() {
    setShareError(null);
    if (navigator.share) {
      try {
        await navigator.share({ url, title: "My Jogo card" });
        return;
      } catch (e) {
        // Closing the share sheet isn't asking for a copy.
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setShareError("Couldn’t copy the link. Select it above to copy it yourself.");
    }
  }

  async function makePrivate() {
    const ok = await confirm(
      "Links and QR codes you’ve shared will stop working. You can make it public again anytime.",
      {
        title: "Make your card private?",
        confirmLabel: "Make private",
        cancelLabel: "Keep it public",
        danger: true,
      },
    );
    if (ok) save({ ...saved, ...settings, username: saved.username, enabled: false });
  }

  return (
    <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-2xl">Share your card</h2>
          <p className="text-sm text-[var(--color-muted)]">
            A public page with your stats that anyone with the link can see. Your group,
            email, and other players&apos; names are never shown.
          </p>
        </div>
        {live && (
          <span className="shrink-0 rounded-full border border-[var(--color-teal)]/50 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-[var(--color-teal)]">
            Public
          </span>
        )}
      </div>

      <div className="space-y-2 text-sm">
        <label htmlFor="card-username" className="block font-medium">
          Choose a username
        </label>
        <div className="field-group flex h-11 items-stretch overflow-hidden rounded-xl border border-[var(--color-field-border)]">
          <span
            className="flex items-center border-r border-[var(--color-border)] bg-[var(--color-tint)] px-3 font-semibold text-[var(--color-muted)]"
            aria-hidden
          >
            /u/
          </span>
          <input
            id="card-username"
            value={settings.username}
            maxLength={USERNAME_MAX + 1}
            onChange={(e) => setSettings({ ...settings, username: e.target.value })}
            placeholder="yourname"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-describedby="card-username-preview"
            className="min-w-0 flex-1 bg-transparent px-3 text-base"
          />
        </div>
        <p id="card-username-preview" className="break-all text-xs text-[var(--color-muted)]">
          Your card&apos;s link:{" "}
          <span className="text-[var(--color-ink)]">
            {host}/u/
            <span className="font-bold text-[var(--color-teal)]">
              {username || "yourname"}
            </span>
          </span>
          <br />
          Letters, numbers, - and _ ({USERNAME_MIN}–{USERNAME_MAX} characters).
        </p>
        {status && (
          <p
            aria-live="polite"
            className={
              status.status === "available" || status.status === "yours"
                ? "text-xs font-semibold text-[var(--color-teal)]"
                : status.status === "checking" || status.status === "failed"
                  ? "text-xs text-[var(--color-muted)]"
                  : "text-xs font-semibold text-[var(--color-danger)]"
            }
          >
            {status.status === "available" || status.status === "yours" ? (
              <Check />
            ) : status.status === "taken" || status.status === "invalid" ? (
              <Cross />
            ) : null}
            {status.status === "checking"
              ? "Checking…"
              : status.status === "failed"
                ? "Couldn’t check this username. You can still try saving it."
              : status.status === "available"
                ? `${username} is available`
                : status.status === "yours"
                  ? `${username} is already yours`
                  : status.status === "taken"
                    ? `${username} is taken. Try another.`
                    : status.message}
          </p>
        )}
      </div>

      <fieldset className="text-sm">
        <legend className="mb-1 text-[var(--color-muted)]">
          Show on the card (wins and games are always shown)
        </legend>
        {SHOW_OPTIONS.map(([key, label]) => (
          <label key={key} className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              checked={settings[key]}
              onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
              className="h-5 w-5 shrink-0 accent-[var(--color-teal)]"
            />
            {label}
          </label>
        ))}
      </fieldset>

      <div className="flex flex-wrap items-center gap-2">
        {!saved.enabled ? (
          <Button
            type="button"
            disabled={pending || blocked}
            onClick={() => save({ ...settings, enabled: true })}
          >
            {pending ? "Saving…" : "Make my card public"}
          </Button>
        ) : (
          <>
            {dirty && (
              <Button
                type="button"
                disabled={pending || blocked}
                onClick={() => save({ ...settings, enabled: true })}
              >
                {pending ? "Saving…" : "Save changes"}
              </Button>
            )}
            <Button type="button" variant="ghost" disabled={pending} onClick={makePrivate}>
              Make private
            </Button>
          </>
        )}
      </div>

      {live && (
        <div className="space-y-2 rounded-2xl border border-[var(--color-border)] p-3 text-sm">
          <p className="break-all font-medium">{url.replace(/^https?:\/\//, "")}</p>
          <div className="flex flex-wrap gap-x-4 font-semibold text-[var(--color-teal)] *:inline-flex *:min-h-11 *:items-center">
            <button
              type="button"
              onClick={shareLink}
            >
              {copied ? "Copied!" : "Share link"}
            </button>
            <a href={`/u/${saved.username}`} target="_blank" rel="noreferrer">
              View card
            </a>
            <a href={`/u/${saved.username}/card.png`} download>
              Download image
            </a>
            <button type="button" onClick={() => setShowQr((v) => !v)} aria-expanded={showQr}>
              {showQr ? "Hide QR code" : "QR code"}
            </button>
          </div>
          <FormError>{shareError}</FormError>
          {showQr && (
            <div className="flex flex-col items-center gap-2 pt-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- generated SVG */}
              <img
                src={`/u/${saved.username}/qr.svg`}
                alt={`QR code for ${url.replace(/^https?:\/\//, "")}`}
                width={208}
                height={208}
                className="rounded-2xl bg-white p-2"
              />
              <p className="text-xs text-[var(--color-muted)]">
                Point a phone camera here to open your card.
              </p>
            </div>
          )}
        </div>
      )}

      <FormError>{error}</FormError>
      <FormSuccess>{message}</FormSuccess>
      {confirmDialog}
    </section>
  );
}
