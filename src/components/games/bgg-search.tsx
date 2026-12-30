"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  addGameFromBggAction,
  linkGameToBggAction,
  searchBggAction,
  type BggPick,
  type PickedGame,
} from "@/lib/game-actions";
import { LOAD_FAILED, attempt } from "@/lib/attempt";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { FormError } from "@/components/ui/form-message";
import { ArrowRight } from "@/components/ui/icons";

/** Credit BGG wherever its data shows (their terms ask for it). */
export function BggCredit({ className }: { className?: string }) {
  return (
    <p className={cn("text-xs text-[var(--color-muted)]", className)}>
      Game data from{" "}
      <a
        href="https://boardgamegeek.com"
        target="_blank"
        rel="noreferrer"
        className="underline hover:text-[var(--color-teal)]"
      >
        BoardGameGeek
      </a>
    </p>
  );
}

/**
 * Search-as-you-type against BoardGameGeek. Calls onPick with the chosen game;
 * the caller decides whether that adds or links it.
 */
export function BggSearch({
  initialQuery = "",
  actionLabel,
  onPick,
  autoFocus,
  inputId = "bgg-search",
}: {
  initialQuery?: string;
  actionLabel: (pick: BggPick) => string;
  onPick: (pick: BggPick) => Promise<string | null>;
  autoFocus?: boolean;
  inputId?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<BggPick[]>([]);
  /** The search the results are for. */
  const [searched, setSearched] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [, startTransition] = useTransition();
  const latest = useRef(0);

  useEffect(() => {
    const q = query.trim();
    const ticket = ++latest.current;
    if (q.length < 2) return;
    const timer = setTimeout(async () => {
      setSearching(true);
      setError(null);
      const result = await attempt(() => searchBggAction(q), LOAD_FAILED);
      if (ticket !== latest.current) return;
      setSearching(false);
      setSearched(q);
      if ("error" in result) {
        setError(result.error);
        setResults([]);
      } else {
        setResults(result.results);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [query]);

  function pick(p: BggPick) {
    setPendingId(p.bggId);
    setError(null);
    startTransition(async () => {
      const result = await attempt(() => onPick(p));
      setPendingId(null);
      if (result) setError(typeof result === "string" ? result : result.error);
    });
  }

  const short = query.trim().length < 2;
  const settled = !short && !searching && !error && searched === query.trim();
  const found = settled && results.length > 0;

  return (
    <div className="space-y-3">
      <Input
        id={inputId}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search BoardGameGeek"
        placeholder="Search BoardGameGeek…"
        autoFocus={autoFocus}
        autoComplete="off"
      />
      {/* Always on the page, so screen readers catch what arrives in it. */}
      <p
        role="status"
        className={cn("text-sm text-[var(--color-muted)] empty:sr-only", found && "sr-only")}
      >
        {searching && !short
          ? "Searching BoardGameGeek…"
          : found
            ? `${results.length} BoardGameGeek match${results.length === 1 ? "" : "es"} shown.`
            : settled
              ? "No BoardGameGeek matches yet. Keep typing, or add it by hand."
              : null}
      </p>
      <FormError>{error}</FormError>
      {!short && results.length > 0 && (
        <ul className="divide-y divide-[var(--color-divider)] rounded-2xl border border-[var(--color-border)] overflow-hidden">
          {results.map((r) => (
            <li key={r.bggId}>
              <button
                type="button"
                disabled={pendingId != null}
                onClick={() => pick(r)}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-[var(--color-tint)] disabled:opacity-60"
              >
                <span className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-sand-deep)]">
                  {r.thumbnail && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={r.thumbnail}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {r.name}
                    {r.year ? (
                      <span className="text-[var(--color-muted)]"> ({r.year})</span>
                    ) : null}
                  </span>
                  <span className="block truncate text-xs text-[var(--color-muted)]">
                    {[
                      r.isExpansion ? "Expansion" : null,
                      r.players ? `${r.players} ${r.players === "1" ? "player" : "players"}` : null,
                      r.playtime,
                      r.jogoGameId ? "already in Jogo" : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-semibold text-[var(--color-teal)]">
                  {pendingId === r.bggId ? "…" : actionLabel(r)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <BggCredit />
    </div>
  );
}

/** Games page: add a game from BGG, then open its page. */
export function AddGameFromBgg() {
  const router = useRouter();
  return (
    <BggSearch
      actionLabel={(p) => (p.jogoGameId ? "Open" : "Add")}
      onPick={async (p) => {
        if (p.jogoGameId) {
          router.push(`/games/${p.jogoGameId}`);
          return null;
        }
        const result = await addGameFromBggAction(p.bggId);
        if ("error" in result) return result.error;
        router.push(`/games/${result.game.id}`);
        return null;
      }}
    />
  );
}

/** Play form: add (or reuse) a game from BGG and hand it back. */
export function PickGameFromBgg({
  initialQuery,
  onPicked,
}: {
  initialQuery: string;
  onPicked: (game: PickedGame) => void;
}) {
  return (
    <BggSearch
      inputId="play-bgg-search"
      initialQuery={initialQuery}
      actionLabel={() => "Pick"}
      onPick={async (p) => {
        const result = await addGameFromBggAction(p.bggId);
        if ("error" in result) return result.error;
        onPicked(result.game);
        return null;
      }}
    />
  );
}

/** Game page: link this game to its BGG entry. */
export function LinkGameToBgg({
  gameId,
  gameName,
}: {
  gameId: string;
  gameName: string;
}) {
  const router = useRouter();
  const [existingId, setExistingId] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <BggSearch
        inputId="link-bgg-search"
        initialQuery={gameName}
        actionLabel={() => "Link"}
        onPick={async (p) => {
          setExistingId(null);
          const result = await linkGameToBggAction(gameId, p.bggId);
          if ("error" in result) {
            setExistingId(result.existingId ?? null);
            return result.error;
          }
          router.refresh();
          return null;
        }}
      />
      {existingId && (
        <Link
          href={`/games/${gameId}?merge=${existingId}#merge`}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--color-teal)]"
        >
          Merge into it instead<ArrowRight />
        </Link>
      )}
    </div>
  );
}
