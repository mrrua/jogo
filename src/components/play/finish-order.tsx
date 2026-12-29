"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

type Player = { id: string; displayName: string; avatarColor: string };

/** Places for a finishing order: tied players share one, as in 1, 1, 3. */
export function placesFromOrder(order: string[], tied: string[]) {
  const places: Record<string, number> = {};
  order.forEach((id, i) => {
    places[id] = i > 0 && tied.includes(id) ? places[order[i - 1]!]! : i + 1;
  });
  return places;
}

/** The finishing order behind saved places, for editing a game. */
export function orderFromPlaces(
  players: { memberId: string; placement: number | null }[],
) {
  const placed = players
    .filter((p) => p.placement != null)
    .sort((a, b) => a.placement! - b.placement!);
  return {
    order: placed.map((p) => p.memberId),
    tied: placed
      .filter((p, i) => i > 0 && placed[i - 1]!.placement === p.placement)
      .map((p) => p.memberId),
  };
}

// Every row is this tall including its gap, so a drag maps straight to a place.
const ROW_PX = 60;

/**
 * Finishing order: tap players first to last, then drag to fix mistakes.
 * The drag handle also takes the arrow keys, and ✕ plus a tap re-places anyone
 * without dragging.
 */
export function FinishOrder({
  players,
  order,
  tied,
  onChange,
}: {
  players: Player[];
  order: string[];
  /** Players sharing a place with the player above them. */
  tied: string[];
  onChange: (order: string[], tied: string[]) => void;
}) {
  const [drag, setDrag] = useState<{ id: string; dy: number } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const startY = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  /** Where focus goes once the button just pressed has gone. */
  const focusNext = useRef<{ key: string; preventScroll: boolean } | null>(null);

  useEffect(() => {
    const next = focusNext.current;
    if (!next) return;
    focusNext.current = null;
    root.current
      ?.querySelector<HTMLElement>(`[data-focus-key="${CSS.escape(next.key)}"]`)
      ?.focus({ preventScroll: next.preventScroll });
  });

  /** A tap (detail > 0) shouldn't move the page; a key press may need to. */
  function focusAfter(key: string, event: React.MouseEvent) {
    focusNext.current = { key, preventScroll: event.detail > 0 };
  }

  const byId = new Map(players.map((p) => [p.id, p]));
  const unplaced = players.filter((p) => !order.includes(p.id));
  const places = placesFromOrder(order, tied);
  const nameOf = (id: string) => byId.get(id)?.displayName ?? "";

  function dropIndex(from: number, dy: number) {
    const moved = from + Math.round(dy / ROW_PX);
    return Math.max(0, Math.min(order.length - 1, moved));
  }

  /** Ties are "with the player above", so they only survive in place. */
  function withoutTiesAround(id: string) {
    const follower = order[order.indexOf(id) + 1];
    return tied.filter(
      (t) => t !== id && !(t === follower && !tied.includes(id)),
    );
  }

  function move(id: string, to: number) {
    const from = order.indexOf(id);
    if (to < 0 || to >= order.length || to === from) return;
    const next = order.filter((x) => x !== id);
    next.splice(to, 0, id);
    // Someone dropped between two tied players splits the tie.
    const below = next[to + 1];
    onChange(
      next,
      withoutTiesAround(id).filter((t) => t !== below && t !== next[0]),
    );
    setAnnouncement(`${nameOf(id)} moved to ${to + 1} of ${order.length}.`);
  }

  const dragFrom = drag ? order.indexOf(drag.id) : -1;
  const dragTo = drag ? dropIndex(dragFrom, drag.dy) : -1;

  return (
    <div ref={root} className="space-y-3">
      {order.length > 0 && (
        <ol className="relative">
          {order.map((id, i) => {
            const player = byId.get(id);
            if (!player) return null;
            const dragging = drag?.id === id;
            const shift = dragging
              ? drag.dy
              : drag && i > dragFrom && i <= dragTo
                ? -ROW_PX
                : drag && i < dragFrom && i >= dragTo
                  ? ROW_PX
                  : 0;
            const isTied = i > 0 && tied.includes(id);
            return (
              <li
                key={id}
                style={{
                  height: ROW_PX,
                  transform: shift ? `translateY(${shift}px)` : undefined,
                }}
                className={cn(
                  "pb-2",
                  dragging ? "relative z-10" : drag && "transition-transform",
                )}
              >
                <div
                  className={cn(
                    "flex h-full items-center gap-2 rounded-2xl border bg-[var(--color-panel)] pr-1",
                    dragging
                      ? "border-[var(--color-cyan)] bg-[var(--color-panel-elevated)] shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
                      : places[id] === 1
                        ? "border-[var(--color-amber)]"
                        : "border-[var(--color-border)]",
                  )}
                >
                  <button
                    type="button"
                    data-focus-key={`move-${id}`}
                    aria-label={`Move ${player.displayName}. Place ${places[id]}. Use the up and down arrow keys.`}
                    className="flex h-full w-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-l-2xl text-[var(--color-muted)] active:cursor-grabbing"
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      startY.current = e.clientY;
                      setDrag({ id, dy: 0 });
                    }}
                    onPointerMove={(e) => {
                      if (dragging) setDrag({ id, dy: e.clientY - startY.current });
                    }}
                    onPointerUp={(e) => {
                      if (!dragging) return;
                      setDrag(null);
                      move(id, dropIndex(i, e.clientY - startY.current));
                    }}
                    onPointerCancel={() => setDrag(null)}
                    onKeyDown={(e) => {
                      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                      e.preventDefault();
                      move(id, i + (e.key === "ArrowUp" ? -1 : 1));
                    }}
                  >
                    <svg aria-hidden width="14" height="18" viewBox="0 0 14 18" fill="currentColor">
                      {[3, 9, 15].flatMap((y) =>
                        [3, 11].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.75" />),
                      )}
                    </svg>
                  </button>
                  <span className="w-6 shrink-0 text-center text-lg font-bold tabular-nums">
                    {places[id]}
                  </span>
                  <Avatar name={player.displayName} color={player.avatarColor} size="sm" />
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {player.displayName}
                  </span>
                  {i > 0 && (
                    <button
                      type="button"
                      aria-pressed={isTied}
                      aria-label={`${player.displayName} tied with ${nameOf(order[i - 1]!)}`}
                      onClick={() =>
                        onChange(
                          order,
                          isTied ? tied.filter((t) => t !== id) : [...tied, id],
                        )
                      }
                      className={cn(
                        "h-11 shrink-0 rounded-xl px-2.5 text-sm font-semibold",
                        isTied
                          ? "bg-[var(--color-cyan)]/20 text-[var(--color-ink)]"
                          : "text-[var(--color-muted)]",
                      )}
                    >
                      {isTied ? "Tied" : "Tie"}
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Take ${player.displayName} out of the order`}
                    onClick={(e) => {
                      focusAfter(`place-${id}`, e);
                      onChange(
                        order.filter((x) => x !== id),
                        withoutTiesAround(id),
                      );
                      setAnnouncement(`${player.displayName} is out of the order.`);
                    }}
                    className="flex h-11 w-11 shrink-0 items-center justify-center text-[var(--color-muted)]"
                  >
                    <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M2 2l10 10M12 2L2 12" />
                    </svg>
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {unplaced.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm text-[var(--color-ink-soft)]">
            {order.length === 0
              ? "Who came first?"
              : `Who came next? ${unplaced.length} left.`}
          </p>
          <div className="flex flex-wrap gap-2">
            {unplaced.map((player, i) => (
              <button
                key={player.id}
                type="button"
                data-focus-key={`place-${player.id}`}
                onClick={(e) => {
                  // With one player left there's only one place for them.
                  const last =
                    unplaced.length === 2
                      ? unplaced.find((p) => p.id !== player.id)
                      : undefined;
                  // On to the next player, or to the finished order.
                  const next = unplaced[i + 1] ?? unplaced[0]!;
                  focusAfter(
                    unplaced.length > 2 ? `place-${next.id}` : `move-${player.id}`,
                    e,
                  );
                  onChange([...order, player.id, ...(last ? [last.id] : [])], tied);
                  setAnnouncement(
                    `${player.displayName} is ${order.length + 1} of ${players.length}.` +
                      (last ? ` ${last.displayName} is last.` : ""),
                  );
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-dashed border-[var(--color-muted)] bg-[var(--color-panel)] py-1 pl-1.5 pr-4 text-sm font-medium"
              >
                <Avatar name={player.displayName} color={player.avatarColor} size="sm" />
                {player.displayName}
              </button>
            ))}
          </div>
        </div>
      )}
      <p className="text-xs text-[var(--color-muted)]">
        Tap players from first to last; the last one is placed for you. Drag
        the dots to change the order, and use Tie when someone shares a place
        with the player above.
      </p>
      <p className="sr-only" role="status">
        {announcement}
      </p>
    </div>
  );
}
