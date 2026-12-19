"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { attempt } from "@/lib/attempt";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { FormError, FormSuccess } from "@/components/ui/form-message";
import { cn } from "@/lib/utils";

type Result = { error?: string; success?: string } | void;

type ConfirmSpec = { title: string; message: string; label: string; danger?: boolean };

/** One button that runs an admin action, asking first when `confirm` is given. */
export function AdminActionButton({
  action,
  label,
  pendingLabel = "Working…",
  confirm,
  variant = "secondary",
}: {
  action: () => Promise<Result>;
  label: string;
  pendingLabel?: string;
  confirm?: ConfirmSpec;
  variant?: "primary" | "secondary" | "ghost" | "danger";
}) {
  const router = useRouter();
  const [ask, dialog] = useConfirm();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function run() {
    if (pending) return;
    if (
      confirm &&
      !(await ask(confirm.message, {
        title: confirm.title,
        confirmLabel: confirm.label,
        danger: confirm.danger,
      }))
    ) {
      return;
    }
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const result = await attempt<Result>(action);
      if (result?.error) {
        setError(result.error);
        return;
      }
      setSuccess(result && "success" in result ? (result.success ?? null) : null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      {dialog}
      <Button type="button" size="sm" variant={variant} onClick={run} disabled={pending}>
        {pending ? pendingLabel : label}
      </Button>
      <div role="status" className="empty:hidden">
        {success && <FormSuccess>{success}</FormSuccess>}
      </div>
      <FormError>{error}</FormError>
    </div>
  );
}

/** A small form that posts to an admin action, then refreshes the page. */
export function AdminForm({
  action,
  submitLabel,
  pendingLabel = "Saving…",
  confirm,
  variant = "secondary",
  className,
  children,
}: {
  action: (fd: FormData) => Promise<Result>;
  submitLabel: string;
  pendingLabel?: string;
  confirm?: ConfirmSpec;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  className?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [ask, dialog] = useConfirm();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const fd = new FormData(e.currentTarget);
    if (
      confirm &&
      !(await ask(confirm.message, {
        title: confirm.title,
        confirmLabel: confirm.label,
        danger: confirm.danger,
      }))
    ) {
      return;
    }
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const result = await attempt<Result>(() => action(fd));
      if (result?.error) {
        setError(result.error);
        return;
      }
      setSuccess(result && "success" in result ? (result.success ?? null) : null);
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className={cn("space-y-3", className)}>
      {dialog}
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="sm" variant={variant} disabled={pending}>
          {pending ? pendingLabel : submitLabel}
        </Button>
        <div role="status" className="empty:hidden">
          {success && <FormSuccess>{success}</FormSuccess>}
        </div>
      </div>
      <FormError>{error}</FormError>
    </form>
  );
}

type CatalogGame = { id: string; name: string; yearPublished: number | null; bggId: number | null };

/** Pick the game to merge into by typing part of its name. */
export function MergeGamePicker({
  sourceName,
  plays,
  catalog,
  suggestedIds,
  action,
}: {
  sourceName: string;
  plays: number;
  catalog: CatalogGame[];
  suggestedIds: string[];
  action: (targetId: string) => Promise<Result>;
}) {
  const [ask, dialog] = useConfirm();
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const q = query.trim().toLowerCase();
  const suggested = new Set(suggestedIds);
  const matches = (
    q
      ? catalog.filter((g) => g.name.toLowerCase().includes(q))
      : catalog.filter((g) => suggested.has(g.id))
  ).slice(0, 12);

  async function merge(target: CatalogGame) {
    if (pending) return;
    const ok = await ask(
      `All ${plays} play${plays === 1 ? "" : "s"} of ${sourceName}, from every group, move to ${target.name}, with their ratings. ${sourceName} is then deleted. This can't be undone.`,
      { title: `Merge into ${target.name}?`, confirmLabel: "Merge", danger: true },
    );
    if (!ok) return;
    setError(null);
    startTransition(async () => {
      const result = await attempt<Result>(() => action(target.id));
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="space-y-3">
      {dialog}
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search the catalog"
        aria-label="Search for the game to merge into"
        className="w-full h-11 rounded-xl border border-[var(--color-field-border)] bg-[var(--color-sand-deep)] px-3 text-[var(--color-ink)] placeholder:text-[var(--color-muted)] outline-none focus:border-[var(--color-teal)]"
      />
      {!q && matches.length > 0 && (
        <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-muted)]">
          Similar names
        </p>
      )}
      {q && matches.length === 0 && (
        <p className="text-sm text-[var(--color-muted)]">No game matches “{query}”.</p>
      )}
      <ul className="divide-y divide-[var(--color-border)] rounded-2xl border border-[var(--color-border)] empty:hidden">
        {matches.map((g) => (
          <li key={g.id} className="flex items-center justify-between gap-3 px-3 py-2">
            <span className="min-w-0 truncate">
              {g.name}
              {g.yearPublished ? (
                <span className="text-[var(--color-muted)]"> ({g.yearPublished})</span>
              ) : null}
              {g.bggId ? <span className="ml-2 text-xs text-[var(--color-cyan)]">BGG</span> : null}
            </span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={pending}
              onClick={() => merge(g)}
            >
              Merge into
            </Button>
          </li>
        ))}
      </ul>
      {pending && <p className="text-sm text-[var(--color-muted)]">Merging…</p>}
      <FormError>{error}</FormError>
    </div>
  );
}
