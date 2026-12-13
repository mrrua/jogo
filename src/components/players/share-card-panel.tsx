"use client";

import { useState, useTransition } from "react";
import { FormError, FormSuccess } from "@/components/ui/form-message";
import { savePublicCardAction } from "@/lib/profile-actions";
import {
  USERNAME_MAX,
  normalizeUsername,
  usernameProblem,
  type PublicCardSettings,
} from "@/lib/public-profile";

const SHOW_OPTIONS = [
  ["showSkill", "Skill"],
  ["showWinRate", "Win rate"],
  ["showFavourites", "Favourite games"],
  ["showRival", "Top rival (record only, shown by initials)"],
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
  const [pending, startTransition] = useTransition();

  const username = normalizeUsername(settings.username);
  const live = saved.enabled && saved.username;
  const url = `${origin}/u/${saved.username}`;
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
      const result = await savePublicCardAction(next);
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
          <span className="shrink-0 rounded-full border border-[var(--color-teal)]/50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--color-teal)]">
            Public
          </span>
        )}
      </div>

      <label className="block text-sm">
        <span className="text-[var(--color-muted)]">Username</span>
        <div className="mt-1 flex h-10 items-center overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] focus-within:border-[var(--color-teal)]">
          <span className="pl-3 text-[var(--color-muted)] whitespace-nowrap">
            {origin.replace(/^https?:\/\//, "")}/u/
          </span>
          <input
            value={settings.username}
            maxLength={USERNAME_MAX + 1}
            onChange={(e) => setSettings({ ...settings, username: e.target.value })}
            placeholder="yourname"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="h-full min-w-0 flex-1 bg-transparent pr-3 outline-none"
          />
        </div>
        {settings.username && username !== settings.username && (
          <span className="mt-1 block text-xs text-[var(--color-muted)]">
            Saved as {username}
          </span>
        )}
      </label>

      <fieldset className="space-y-2 text-sm">
        <legend className="mb-1 text-[var(--color-muted)]">
          Show on the card (wins and games are always shown)
        </legend>
        {SHOW_OPTIONS.map(([key, label]) => (
          <label key={key} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings[key]}
              onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
              className="h-4 w-4 accent-[var(--color-teal)]"
            />
            {label}
          </label>
        ))}
      </fieldset>

      <div className="flex flex-wrap items-center gap-2">
        {!saved.enabled ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => save({ ...settings, enabled: true })}
            className="rounded-xl bg-[var(--color-teal)] px-4 py-2 font-semibold text-[var(--color-on-primary)] disabled:opacity-60"
          >
            {pending ? "Saving…" : "Make my card public"}
          </button>
        ) : (
          <>
            {dirty && (
              <button
                type="button"
                disabled={pending}
                onClick={() => save({ ...settings, enabled: true })}
                className="rounded-xl bg-[var(--color-teal)] px-4 py-2 font-semibold text-[var(--color-on-primary)] disabled:opacity-60"
              >
                {pending ? "Saving…" : "Save changes"}
              </button>
            )}
            <button
              type="button"
              disabled={pending}
              onClick={() => save({ ...saved, ...settings, username: saved.username, enabled: false })}
              className="rounded-xl border border-[var(--color-border)] px-4 py-2 font-semibold text-[var(--color-muted)] hover:text-[var(--color-ink)] disabled:opacity-60"
            >
              Make private
            </button>
          </>
        )}
      </div>

      {live && (
        <div className="space-y-2 rounded-2xl border border-[var(--color-border)] p-3 text-sm">
          <p className="truncate font-medium">{url.replace(/^https?:\/\//, "")}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 font-semibold text-[var(--color-teal)]">
            <button
              type="button"
              onClick={async () => {
                if (navigator.share) {
                  try {
                    await navigator.share({ url, title: "My Jogo card" });
                    return;
                  } catch {
                    // Cancelled or unsupported: fall back to copying.
                  }
                }
                await navigator.clipboard.writeText(url);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
            >
              {copied ? "Copied!" : "Share link"}
            </button>
            <a href={`/u/${saved.username}`} target="_blank" rel="noreferrer">
              View card
            </a>
            <a href={`/u/${saved.username}/card.png`} download>
              Download image
            </a>
          </div>
        </div>
      )}

      {error && <FormError>{error}</FormError>}
      {message && <FormSuccess>{message}</FormSuccess>}
    </section>
  );
}
