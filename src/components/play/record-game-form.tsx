"use client";

import { format, parseISO } from "date-fns";
import Link from "next/link";
import { useRouter, unstable_rethrow } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import {
  addGuestAction,
  createGameAction,
  recordSessionAction,
  updateSessionAction,
} from "@/lib/actions";
import {
  MAX_TEAMS,
  OUTCOME_MODES,
  bestScorers,
  isScoreMode,
  outcomeModeLabel,
  parseTypedNumber,
  teamLabel,
  type OutcomeMode,
} from "@/lib/outcome";
import {
  clearDraft,
  newRequestId,
  readDraft,
  writeDraft,
  type PlayDraft,
} from "@/lib/play-draft";
import { LOAD_FAILED, attempt } from "@/lib/attempt";
import { GAME_CATEGORIES } from "@/lib/validations";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Choice, ChoiceGroup, TickBox } from "@/components/ui/choice";
import { useConfirm } from "@/components/ui/confirm";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useUnsavedChanges } from "@/components/ui/use-unsaved-changes";
import { PickGameFromBgg } from "@/components/games/bgg-search";
import {
  FinishOrder,
  orderFromPlaces,
  placesFromOrder,
} from "@/components/play/finish-order";
import { PhotoInput } from "@/components/play/photo-input";
import { FormError } from "@/components/ui/form-message";
import { Crown, Minus, Plus, PlusMinus } from "@/components/ui/icons";

type GameOption = {
  id: string;
  name: string;
  category: string;
  minPlayers?: number | null;
  maxPlayers?: number | null;
  isCooperative?: boolean | null;
};

type MemberOption = {
  id: string;
  displayName: string;
  avatarColor: string;
  isGuest?: boolean;
  /** Retired or no longer in the group. Only offered when editing a game. */
  former?: boolean;
};

type InitialSession = {
  id: string;
  gameId: string;
  playedAt: string;
  notes: string;
  outcomeMode?: OutcomeMode;
  highlightNote?: string;
  hasPhoto?: boolean;
  winnerIds: string[];
  participants: {
    memberId: string;
    score: number | null;
    placement: number | null;
    team?: number | null;
  }[];
};

type FormProps = {
  games: GameOption[];
  quickPickGames?: GameOption[];
  bggEnabled?: boolean;
  members: MemberOption[];
  lastOutcomeByGame?: Record<string, OutcomeMode>;
  initial?: InitialSession;
  /** Starting point for a new game ("Play again"); ignored when editing. */
  preset?: {
    gameId?: string;
    memberIds: string[];
    outcomeMode?: OutcomeMode;
    teams: Record<string, number>;
  };
  /** Night to record into (yyyy-mm-dd), from an empty night's page. */
  presetDate?: string;
  /** Where a half-entered new game is kept in this browser. */
  draftKey?: string;
  /** What this form was opened for: "new", a game, or a "Play again". */
  startKey?: string;
};

/** The parts of the form an error can point at. */
type Field = "game" | "playedAt" | "players" | "outcome";
type Problem = { field: Field | "save"; message: string };

const COOP_STATS = "Doesn’t change wins, streaks, Skill or head-to-head.";

const OUTCOME_HELP: Record<OutcomeMode, string> = {
  winner: "Pick who won.",
  score: "Enter scores; the highest score wins.",
  low_score: "Enter scores; the lowest score wins.",
  place: "Put everyone in finishing order.",
  team: "Split players into teams and pick the team that won.",
  coop: `Everyone plays together against the game. ${COOP_STATS}`,
};

function toLocalInputValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** "2026-12-18T19:30" → "Fri, Dec 18, 2026 · 7:30 PM" */
function readableTime(local: string) {
  const date = parseISO(local);
  return Number.isNaN(date.getTime())
    ? "Not set"
    : format(date, "EEE, MMM d, yyyy · h:mm a");
}

function isInFuture(local: string) {
  return new Date(local).getTime() > Date.now() + 60_000;
}

const FUTURE_DATE = "That’s in the future. Set when you played.";

function joinNames(names: string[]) {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function readScores(ids: string[], scores: Record<string, string>) {
  return Object.fromEntries(ids.map((id) => [id, parseTypedNumber(scores[id])]));
}

const MINUS = /^\s*[-−–]/;

function isNegative(score: string | undefined) {
  return MINUS.test(score ?? "");
}

function flipSign(score: string | undefined = "") {
  return isNegative(score) ? score.replace(MINUS, "") : `-${score.trim()}`;
}

/** Ties the save button to the form it sits outside of. */
const FORM_ID = "record-game";

/** A setting that's usually right as it is, in one line with a way to change it. */
function SettledRow({
  id,
  label,
  value,
  onChange,
}: {
  /** For the Change button. */
  id?: string;
  label: string;
  value: string;
  onChange: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] pl-4">
      <p className="my-2.5 line-clamp-2 min-w-0 text-sm">
        <span className="text-[var(--color-muted)]">{label}: </span>
        <span className="font-semibold">{value}</span>
      </p>
      <button
        type="button"
        id={id}
        onClick={onChange}
        aria-label={`Change ${label.toLowerCase()}, now ${value}`}
        className="min-h-11 shrink-0 scroll-mt-20 px-4 text-sm font-semibold text-[var(--color-teal)] rounded-xl focus-visible:outline-2 focus-visible:outline-[var(--color-cyan)]"
      >
        Change
      </button>
    </div>
  );
}

/** Move to a field that has just been opened. */
function focusSoon(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

const noSubscription = () => () => {};

/**
 * Drafts live in the browser, so the server renders a blank form and the
 * browser swaps in the draft (or a fresh local time) once it takes over.
 */
export function RecordGameForm(props: FormProps) {
  const inBrowser = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  const [start, setStart] = useState<{
    count: number;
    use: "match" | "any" | "none";
    /** What "Start over" just threw away, so it can be brought back. */
    cleared?: PlayDraft;
  }>({
    count: 0,
    use: "match",
  });
  return (
    <GameForm
      {...props}
      key={`${inBrowser}-${start.count}`}
      inBrowser={inBrowser}
      useDraft={start.use}
      cleared={start.cleared}
      onRestart={(use, cleared) =>
        setStart((s) => ({ count: s.count + 1, use, cleared }))
      }
    />
  );
}

function GameForm({
  games: initialGames,
  quickPickGames = [],
  bggEnabled = false,
  members: knownMembers,
  lastOutcomeByGame = {},
  initial,
  preset,
  presetDate,
  draftKey,
  startKey = "new",
  inBrowser,
  useDraft,
  cleared,
  onRestart,
}: FormProps & {
  inBrowser: boolean;
  useDraft: "match" | "any" | "none";
  cleared?: PlayDraft;
  onRestart: (use: "any" | "none", cleared?: PlayDraft) => void;
}) {
  const router = useRouter();
  // Guests added here count before the page has caught up with them.
  const [addedGuests, setAddedGuests] = useState<MemberOption[]>([]);
  const members = [
    ...knownMembers,
    ...addedGuests.filter((g) => !knownMembers.some((m) => m.id === g.id)),
  ];
  const rosterMembers = members.filter((m) => !m.isGuest);
  const guestMembers = members.filter((m) => m.isGuest);

  const [stored] = useState<PlayDraft | null>(() =>
    inBrowser && draftKey && !initial && useDraft !== "none"
      ? readDraft(draftKey)
      : null,
  );
  // Plain Play picks up any unfinished game. Play from a game or a past result
  // starts as asked, and offers the unfinished one instead.
  const restores =
    stored != null &&
    (useDraft === "any" || startKey === "new" || stored.startKey === startKey);
  const [draft] = useState<PlayDraft | null>(() => {
    if (!restores || !stored) return null;
    const known = new Set(members.map((m) => m.id));
    return {
      ...stored,
      selected: stored.selected.filter((id) => known.has(id)),
      order: stored.order.filter((id) => known.has(id)),
      tied: stored.tied.filter((id) => known.has(id)),
      winnerIds: stored.winnerIds.filter((id) => known.has(id)),
    };
  });
  const [showWaiting, setShowWaiting] = useState(stored != null && !restores);

  const [games, setGames] = useState(() =>
    draft?.game && !initialGames.some((g) => g.id === draft.game!.id)
      ? [...initialGames, draft.game]
      : initialGames,
  );
  const [query, setQuery] = useState("");
  const [gameId, setGameId] = useState(
    draft ? (draft.game?.id ?? "") : (initial?.gameId ?? preset?.gameId ?? ""),
  );
  const [showAddGame, setShowAddGame] = useState(false);
  const [addName, setAddName] = useState("");
  const [selected, setSelected] = useState<string[]>(
    draft?.selected ??
      initial?.participants.map((p) => p.memberId) ??
      (preset && preset.memberIds.length > 0 ? preset.memberIds : undefined) ??
      rosterMembers.map((m) => m.id),
  );
  const [scores, setScores] = useState<Record<string, string>>(() => {
    if (draft) return draft.scores;
    const map: Record<string, string> = {};
    for (const p of initial?.participants ?? []) {
      map[p.memberId] = p.score == null ? "" : String(p.score);
    }
    return map;
  });
  const [finish, setFinish] = useState<{ order: string[]; tied: string[] }>(() => {
    if (draft) return { order: draft.order, tied: draft.tied };
    return initial?.outcomeMode === "place"
      ? orderFromPlaces(initial.participants)
      : { order: [], tied: [] };
  });
  const [winnerIds, setWinnerIds] = useState<string[]>(() => {
    if (draft) return draft.winnerIds;
    if (!initial) return [];
    const mode = initial.outcomeMode ?? "winner";
    if (!isScoreMode(mode)) return initial.winnerIds;
    // Older games may have saved the wrong scorer; show what the scores say.
    const best = bestScorers(
      initial.participants.map((p) => p.memberId),
      Object.fromEntries(initial.participants.map((p) => [p.memberId, p.score])),
      mode,
    );
    const kept = initial.winnerIds.filter((id) => best.includes(id));
    return kept.length > 0 ? kept : best;
  });
  const [outcomeMode, setOutcomeMode] = useState<OutcomeMode>(
    draft?.outcomeMode ??
      initial?.outcomeMode ??
      preset?.outcomeMode ??
      (preset?.gameId ? lastOutcomeByGame[preset.gameId] : undefined) ??
      (preset?.gameId &&
      initialGames.find((g) => g.id === preset.gameId)?.isCooperative
        ? "coop"
        : undefined) ??
      "winner",
  );
  const [teams, setTeams] = useState<Record<string, number>>(() => {
    if (draft) return draft.teams;
    const map: Record<string, number> = {};
    for (const p of initial?.participants ?? []) {
      if (p.team != null) map[p.memberId] = p.team;
    }
    if (!initial && preset) Object.assign(map, preset.teams);
    return map;
  });
  const [teamCount, setTeamCount] = useState(
    () => draft?.teamCount ?? Math.max(2, ...Object.values(teams)),
  );
  const [winningTeam, setWinningTeam] = useState<number | null>(() => {
    if (draft) return draft.winningTeam;
    if (initial?.outcomeMode !== "team") return null;
    const winner = initial.participants.find((p) =>
      initial.winnerIds.includes(p.memberId),
    );
    return winner?.team ?? null;
  });
  const [coopResult, setCoopResult] = useState<"won" | "lost" | null>(() => {
    if (draft) return draft.coopResult;
    if (initial?.outcomeMode !== "coop") return null;
    return initial.winnerIds.length > 0 ? "won" : "lost";
  });
  const [playedAt, setPlayedAt] = useState(
    () =>
      draft?.playedAt ??
      initial?.playedAt ??
      (presetDate ? `${presetDate}T19:00` : toLocalInputValue(new Date())),
  );
  // "Now" means when the game is saved, until someone sets a time.
  const [playedNow, setPlayedNow] = useState(!draft && !initial && !presetDate);
  const [showDate, setShowDate] = useState(Boolean(presetDate) && !draft && !initial);
  const [showModes, setShowModes] = useState(false);
  // Everyone usually plays, so the list only opens to change that.
  const [showPlayers, setShowPlayers] = useState(selected.length < 2);
  const [showGames, setShowGames] = useState(gameId === "");
  /** Arrow keys choose as they move, so only a tap or Enter settles the game. */
  const browsingGames = useRef(false);
  const [notes, setNotes] = useState(draft?.notes ?? initial?.notes ?? "");
  const [highlightNote, setHighlightNote] = useState(
    draft?.highlightNote ?? initial?.highlightNote ?? "",
  );
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [requestId] = useState(() => draft?.requestId ?? newRequestId());

  const [problem, setProblem] = useState<Problem | null>(null);
  const [askMissing, setAskMissing] = useState(false);
  const [pending, startTransition] = useTransition();
  const [addGameError, setAddGameError] = useState<string | null>(null);
  const [addingGame, setAddingGame] = useState(false);
  const [guestName, setGuestName] = useState("");
  // A new group has no one to pick yet, so it starts with a name to type.
  const [showAddGuest, setShowAddGuest] = useState(members.length < 2);
  const [guestError, setGuestError] = useState<string | null>(null);
  const [addingGuest, setAddingGuest] = useState(false);
  const [teamMoves, setTeamMoves] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  const currentGame = games.find((g) => g.id === gameId);

  // ── Draft ────────────────────────────────────────────────────
  const entered: Omit<PlayDraft, "savedAt" | "startKey" | "requestId"> = {
    game: currentGame
      ? {
          id: currentGame.id,
          name: currentGame.name,
          category: currentGame.category,
          minPlayers: currentGame.minPlayers,
          maxPlayers: currentGame.maxPlayers,
          isCooperative: currentGame.isCooperative,
        }
      : null,
    outcomeMode,
    selected,
    scores,
    order: finish.order,
    tied: finish.tied,
    winnerIds,
    teams,
    teamCount,
    winningTeam,
    coopResult,
    playedAt,
    notes,
    highlightNote,
    hadPhoto: photo != null,
  };
  const snapshot = JSON.stringify(entered);
  const [untouched] = useState(snapshot);
  const saved = useRef(false);

  useEffect(() => {
    if (!inBrowser || !draftKey || initial || saved.current) return;
    // Opening the form isn't a draft yet, and mustn't replace one.
    if (snapshot === untouched) return;
    writeDraft(draftKey, {
      ...(JSON.parse(snapshot) as typeof entered),
      savedAt: Date.now(),
      startKey,
      requestId,
    });
  }, [snapshot, untouched, inBrowser, draftKey, initial, startKey, requestId]);

  const changed =
    initial != null &&
    (snapshot !== untouched || photo != null || guestName.trim() !== "");
  const allowLeaving = useUnsavedChanges(changed, () =>
    confirm("Your changes to this result will be lost.", {
      title: "Leave without saving?",
      confirmLabel: "Leave",
      cancelLabel: "Keep editing",
      danger: true,
    }),
  );

  function startOver() {
    if (draftKey) clearDraft(draftKey);
    onRestart("none", {
      ...entered,
      // A photo from before a reload is already gone, but still worth a mention.
      hadPhoto: entered.hadPhoto || (draft?.hadPhoto ?? false),
      savedAt: Date.now(),
      startKey,
      requestId,
    });
    focusSoon("undo-start-over");
  }

  function undoStartOver() {
    if (!draftKey || !cleared) return;
    writeDraft(draftKey, cleared);
    onRestart("any");
  }

  // ── Editing the result ───────────────────────────────────────
  /** Any change makes the last error, or "Save anyway" question, out of date. */
  function edited() {
    setProblem(null);
    setAskMissing(false);
    setTeamMoves(null);
  }

  function selectGame(id: string, picked?: GameOption) {
    edited();
    setGameId(id);
    if (initial) return;
    const remembered = lastOutcomeByGame[id];
    if (remembered) changeMode(remembered);
    // First time with a game BGG calls cooperative: start in co-op mode.
    else if ((picked ?? games.find((g) => g.id === id))?.isCooperative) {
      changeMode("coop");
    }
  }

  /** Fold the list away, leaving the game in one line with "Change". */
  function settleGame() {
    setShowGames(false);
    setQuery("");
    setShowAddGame(false);
    focusSoon("change-game");
  }

  function addPickedGame(game: GameOption) {
    setGames((prev) =>
      prev.some((g) => g.id === game.id)
        ? prev
        : [...prev, game].sort((a, b) => a.name.localeCompare(b.name)),
    );
    selectGame(game.id, game);
    settleGame();
  }

  function changeMode(mode: OutcomeMode) {
    edited();
    setOutcomeMode(mode);
    // Switching between high and low score flips who's winning.
    suggestWinners(scores, mode);
    if (mode === "team") {
      // Deal unassigned players onto teams alternately so there's a starting split.
      setTeams((prev) => {
        const next = { ...prev };
        let i = 0;
        for (const id of selected) {
          if (next[id] == null) next[id] = (i % teamCount) + 1;
          i += 1;
        }
        return next;
      });
    }
  }

  /** Pick the best scorer(s) for the given mode: highest or lowest. */
  function suggestWinners(
    nextScores: Record<string, string>,
    mode: OutcomeMode,
    ids: string[] = selected,
  ) {
    if (!isScoreMode(mode)) return;
    setWinnerIds(bestScorers(ids, readScores(ids, nextScores), mode));
  }

  function setScore(id: string, value: string) {
    edited();
    const nextScores = { ...scores, [id]: value };
    setScores(nextScores);
    suggestWinners(nextScores, outcomeMode);
  }

  const filteredGames = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const base =
        quickPickGames.length > 0
          ? quickPickGames
          : [...games].sort((a, b) => a.name.localeCompare(b.name)).slice(0, 12);
      // Keep the picked game visible even when it isn't a quick pick
      // (e.g. arriving from a game's Play button).
      const picked = games.find((g) => g.id === gameId);
      return picked && !base.some((g) => g.id === picked.id) ? [picked, ...base] : base;
    }
    return games
      .filter((g) => g.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, 20);
  }, [games, query, quickPickGames, gameId]);

  const selectedMembers = members.filter((m) => selected.includes(m.id));
  const nameOf = (id: string) =>
    members.find((m) => m.id === id)?.displayName ?? "";

  function toggleMember(id: string) {
    edited();
    const next = selected.includes(id)
      ? selected.filter((x) => x !== id)
      : [...selected, id];
    setSelected(next);
    if (isScoreMode(outcomeMode)) suggestWinners(scores, outcomeMode, next);
    else setWinnerIds((w) => w.filter((wid) => next.includes(wid)));
    if (!next.includes(id) && finish.order.includes(id)) {
      // Drop their place, and the tie of anyone who was level with them.
      const follower = finish.order[finish.order.indexOf(id) + 1];
      setFinish({
        order: finish.order.filter((x) => x !== id),
        tied: finish.tied.filter(
          (t) => t !== id && !(t === follower && !finish.tied.includes(id)),
        ),
      });
    }
    if (outcomeMode === "team" && !selected.includes(id) && teams[id] == null) {
      // New player joins the smallest team.
      const sizes = Array.from({ length: teamCount }, (_, i) => ({
        team: i + 1,
        size: next.filter((x) => teams[x] === i + 1).length,
      })).sort((a, b) => a.size - b.size || a.team - b.team);
      setTeams((prev) => ({ ...prev, [id]: sizes[0]!.team }));
    }
  }

  // In score modes the scores choose the winner; ties can be broken by tapping.
  const typedScores = readScores(selected, scores);
  const tiedBest = isScoreMode(outcomeMode)
    ? bestScorers(selected, typedScores, outcomeMode)
    : [];

  function toggleWinner(id: string) {
    edited();
    setWinnerIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      // Breaking a tie always leaves someone winning.
      return isScoreMode(outcomeMode) && next.length === 0 ? tiedBest : next;
    });
  }

  function pickGuest(guest: MemberOption) {
    setAddedGuests((prev) =>
      prev.some((g) => g.id === guest.id) ? prev : [...prev, guest],
    );
    if (!selected.includes(guest.id)) toggleMember(guest.id);
  }

  // What to do once the server answers, with the form as it is by then.
  const onServerAnswer = useRef({ addPickedGame, pickGuest });
  useEffect(() => {
    onServerAnswer.current = { addPickedGame, pickGuest };
  });

  async function onAddGame(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (addingGame) return;
    setAddGameError(null);
    setAddingGame(true);
    const formData = new FormData(e.currentTarget);
    const result = await attempt(() => createGameAction(formData), LOAD_FAILED);
    setAddingGame(false);
    if (result.error !== undefined) setAddGameError(result.error);
    else onServerAnswer.current.addPickedGame(result.game);
  }

  async function onAddGuest() {
    if (addingGuest) return;
    setGuestError(null);
    if (!guestName.trim()) {
      setGuestError("Type their name.");
      document.getElementById("guest-name")?.focus();
      return;
    }
    setAddingGuest(true);
    const result = await attempt(() => addGuestAction(guestName), LOAD_FAILED);
    setAddingGuest(false);
    if (result.error !== undefined) {
      setGuestError(result.error);
    } else {
      onServerAnswer.current.pickGuest(result.guest);
      setGuestName("");
    }
    // Ready for the next guest, or to correct this one.
    focusSoon("guest-name");
  }

  /** Fold the players away. A name still being typed is added first. */
  function settlePlayers() {
    if (guestName.trim()) {
      void onAddGuest();
      return;
    }
    setShowPlayers(false);
    focusSoon("change-players");
  }

  // ── What's still needed ──────────────────────────────────────
  const teamsInUse = Array.from({ length: teamCount }, (_, i) => i + 1);
  const teamNames = (t: number) =>
    selectedMembers.filter((m) => teams[m.id] === t).map((m) => m.displayName);
  const places = placesFromOrder(finish.order, finish.tied);

  const missing = isScoreMode(outcomeMode)
    ? selected.filter((id) => typedScores[id] == null)
    : outcomeMode === "place"
      ? selected.filter((id) => places[id] == null)
      : [];

  /** The first thing stopping a save: `hint` for the bar, `message` for the field. */
  const blocker = ((): {
    field: Field;
    hint: string;
    message: string;
    focusId?: string;
  } | null => {
    if (!gameId) return { field: "game", hint: "Pick a game", message: "Pick a game." };
    if (!playedAt) {
      return {
        field: "playedAt",
        hint: "Set when you played",
        message: "Set when you played.",
        focusId: "playedAt",
      };
    }
    if (guestName.trim()) {
      return {
        field: "players",
        hint: `Add ${guestName.trim()}, or clear the name`,
        message: `${guestName.trim()} isn’t added yet. Tap Add, or clear the name.`,
        focusId: "guest-name",
      };
    }
    const minPlayers = outcomeMode === "coop" ? 1 : 2;
    if (selected.length < minPlayers) {
      const message =
        minPlayers === 1 ? "Select at least 1 player" : "Select at least 2 players";
      return { field: "players", hint: message, message: `${message}.` };
    }
    const outcome = (hint: string, message = `${hint}.`, focusId?: string) => ({
      field: "outcome" as const,
      hint,
      message,
      focusId,
    });
    if (isScoreMode(outcomeMode)) {
      const unreadable = selected.find((id) => Number.isNaN(typedScores[id]));
      if (unreadable) {
        return outcome(
          `Check ${nameOf(unreadable)}’s score`,
          `${nameOf(unreadable)}’s score isn’t a number. Use digits, like 42 or 3.5.`,
          `score-${unreadable}`,
        );
      }
      if (missing.length === selected.length) {
        return outcome(
          "Enter the scores",
          "Enter the scores.",
          `score-${selectedMembers[0]?.id}`,
        );
      }
      return null;
    }
    if (outcomeMode === "place") {
      return finish.order.length === 0 ? outcome("Tap who came first") : null;
    }
    if (outcomeMode === "team") {
      const inPlay = teamsInUse.filter((t) => teamNames(t).length > 0);
      if (selected.some((id) => teams[id] == null)) {
        return outcome("Put every player on a team");
      }
      if (inPlay.length < 2) return outcome("Use at least 2 teams");
      if (winningTeam == null || !inPlay.includes(winningTeam)) {
        return outcome("Pick the winning team");
      }
      return null;
    }
    if (outcomeMode === "coop") {
      return coopResult
        ? null
        : outcome("Did the group win?", "Say whether the group won or lost.");
    }
    return winnerIds.length === 0 ? outcome("Pick a winner") : null;
  })();

  /** The result in words, to check at a glance before saving. */
  const resultLine = (() => {
    if (blocker) return null;
    if (outcomeMode === "coop") {
      return coopResult === "won" ? "The group won" : "The game won";
    }
    if (outcomeMode === "team") return `${teamLabel(winningTeam!)} won`;
    const winners =
      outcomeMode === "place"
        ? finish.order.filter((id) => places[id] === 1)
        : winnerIds;
    const names = joinNames(winners.map(nameOf));
    return winners.length > 1 ? `${names} tied for the win` : `${names} won`;
  })();

  function showProblem(field: Field, message: string, focusId?: string) {
    setProblem({ field, message });
    // After the message renders, so it's on screen too.
    requestAnimationFrame(() => {
      document.getElementById(`field-${field}`)?.scrollIntoView({ block: "start" });
      document
        .getElementById(focusId ?? `field-${field}`)
        ?.focus({ preventScroll: true });
    });
  }

  const fieldError = (field: Field) =>
    problem?.field === field ? <FormError>{problem.message}</FormError> : null;

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending || photoBusy) return;
    setProblem(null);
    if (blocker) {
      if (blocker.field === "playedAt") setShowDate(true);
      if (blocker.field === "players") setShowPlayers(true);
      showProblem(blocker.field, blocker.message, blocker.focusId);
      return;
    }
    if (!playedNow && playedAt !== initial?.playedAt && isInFuture(playedAt)) {
      setShowDate(true);
      showProblem("playedAt", FUTURE_DATE, "playedAt");
      return;
    }
    if (missing.length > 0) {
      setAskMissing(true);
      return;
    }
    save();
  }

  function save() {
    setAskMissing(false);
    const formData = new FormData();
    formData.set("clientRequestId", requestId);
    formData.set("gameId", gameId);
    formData.set("outcomeMode", outcomeMode);
    formData.set("playedAt", playedNow ? toLocalInputValue(new Date()) : playedAt);
    formData.set("notes", notes);
    formData.set("highlightNote", highlightNote);
    if (photo) formData.set("highlightImage", photo);
    for (const id of selected) {
      formData.append("participantIds", id);
      formData.set(`score_${id}`, scores[id] ?? "");
      formData.set(`placement_${id}`, places[id] ? String(places[id]) : "");
      if (outcomeMode === "team" && teams[id] != null) {
        formData.set(`team_${id}`, String(teams[id]));
      }
    }
    if (outcomeMode === "team" && winningTeam != null) {
      formData.set("winningTeam", String(winningTeam));
    }
    if (outcomeMode === "coop" && coopResult) {
      formData.set("coopResult", coopResult);
    }
    for (const id of winnerIds) {
      formData.append("winnerIds", id);
    }

    startTransition(async () => {
      try {
        const result = initial
          ? await updateSessionAction(initial.id, formData)
          : await recordSessionAction(formData);
        if (result.error !== undefined) {
          setProblem({ field: "save", message: result.error });
          return;
        }
        saved.current = true;
        if (draftKey && !initial) clearDraft(draftKey);
        const notice = new URLSearchParams();
        if (!initial) notice.set("recorded", result.alreadySaved ? "earlier" : "1");
        if (result.photoFailed) notice.set("photo", "failed");
        const next = `/history/${result.sessionId}${notice.size > 0 ? `?${notice}` : ""}`;
        allowLeaving();
        if (initial) router.replace(next);
        else router.push(next);
      } catch (error) {
        unstable_rethrow(error);
        setProblem({
          field: "save",
          message: initial
            ? "Couldn’t confirm your changes were saved. Everything is still here, so check your connection and try again."
            : "Couldn’t confirm this game was saved. Everything is still here, so check your connection and try again. It won’t be recorded twice.",
        });
      }
    });
  }

  const playerCountWarning = (() => {
    if (!currentGame || selected.length === 0) return null;
    const { minPlayers: min, maxPlayers: max } = currentGame;
    const n = selected.length;
    const span = min && max ? (min === max ? `${min}` : `${min}–${max}`) : null;
    if (max && n > max) {
      return `${currentGame.name} is for ${span ?? `up to ${max}`} ${max === 1 ? "player" : "players"}; you've picked ${n}.`;
    }
    if (min && n < min && n >= 1) {
      return `${currentGame.name} needs at least ${min} players; you've picked ${n}.`;
    }
    return null;
  })();

  const hasExtras = Boolean(
    draft?.notes ||
      draft?.highlightNote ||
      draft?.hadPhoto ||
      initial?.notes ||
      initial?.highlightNote ||
      initial?.hasPhoto,
  );

  const playerChoice = (member: MemberOption, guest: boolean) => (
    <Choice
      key={member.id}
      type="checkbox"
      name="player"
      shape="card"
      checked={selected.includes(member.id)}
      onChange={() => toggleMember(member.id)}
      selectedClassName={
        guest
          ? "border-[var(--color-amber)] bg-[var(--color-amber)]/10"
          : "border-[var(--color-teal)] bg-[var(--color-teal)]/10"
      }
      className={cn("min-h-12 gap-2 py-1.5", guest && !selected.includes(member.id) && "border-dashed")}
    >
      <Avatar name={member.displayName} color={member.avatarColor} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-medium">
          {member.displayName}
        </span>
        {member.former && (
          <span className="block text-xs text-[var(--color-muted)]">
            former member
          </span>
        )}
      </span>
      <TickBox
        checked={selected.includes(member.id)}
        className={
          guest
            ? "border-[var(--color-amber)] bg-[var(--color-amber)] text-[var(--color-on-accent)]"
            : "border-[var(--color-teal)] bg-[var(--color-teal)] text-[var(--color-on-primary)]"
        }
      />
    </Choice>
  );

  const noMatch = query.trim() !== "" && filteredGames.length === 0;

  return (
    <div className="max-w-[45rem] lg:grid lg:max-w-none lg:grid-cols-[minmax(0,45rem)_18rem] lg:gap-8">
      <div className="min-w-0 space-y-4 sm:space-y-6">
      {draft && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-x-4 rounded-2xl border border-[var(--color-cyan)]/40 bg-[var(--color-panel)] px-4 py-2"
        >
          <p className="min-w-0 flex-1 py-1.5 text-sm">
            Picked up where you left off.
            {draft.hadPhoto && " You’ll need to pick the photo again."}
          </p>
          <button
            type="button"
            onClick={startOver}
            className="min-h-11 text-sm font-semibold text-[var(--color-cyan)]"
          >
            Start over
          </button>
        </div>
      )}
      {cleared && snapshot === untouched && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 rounded-2xl border border-[var(--color-cyan)]/40 bg-[var(--color-panel)] px-4 py-2">
          <p id="start-over-note" className="min-w-0 flex-1 py-1.5 text-sm">
            Cleared. This is a new game.
          </p>
          <button
            type="button"
            id="undo-start-over"
            aria-describedby="start-over-note"
            onClick={undoStartOver}
            className="-mr-2 min-h-11 px-2 text-sm font-semibold text-[var(--color-cyan)] rounded-xl focus-visible:outline-2 focus-visible:outline-[var(--color-cyan)]"
          >
            Undo
          </button>
        </div>
      )}
      {showWaiting && stored && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 rounded-2xl border border-[var(--color-cyan)]/40 bg-[var(--color-panel)] px-4 py-2">
          <p className="min-w-0 flex-1 py-1.5 text-sm">
            You have an unfinished game{stored.game ? ` of ${stored.game.name}` : ""}.
            Starting this one replaces it.
          </p>
          <button
            type="button"
            onClick={() => {
              setShowWaiting(false);
              onRestart("any");
            }}
            className="min-h-11 text-sm font-semibold text-[var(--color-cyan)]"
          >
            Finish that one
          </button>
        </div>
      )}

      {!showGames && currentGame ? (
        <SettledRow
          id="change-game"
          label="Game"
          value={currentGame.name}
          onChange={() => {
            setShowGames(true);
            focusSoon("field-game");
          }}
        />
      ) : (
        <ChoiceGroup id="field-game" legend="Game">
          {fieldError("game")}
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your games…"
            aria-label="Search your games"
            autoComplete="off"
            enterKeyHint="search"
          />
          {noMatch ? (
            <p className="text-sm text-[var(--color-ink-soft)]" role="status">
              No match for “{query.trim()}”.
            </p>
          ) : (
            <div
              className="flex flex-wrap gap-2"
              onKeyDown={(e) => {
                browsingGames.current = e.key.startsWith("Arrow");
                if (e.key === "Enter" && currentGame) {
                  e.preventDefault();
                  settleGame();
                }
              }}
              onKeyUp={() => {
                browsingGames.current = false;
              }}
            >
              {filteredGames.map((game) => (
                <Choice
                  key={game.id}
                  type="radio"
                  name="game"
                  checked={gameId === game.id}
                  onChange={() => {
                    selectGame(game.id);
                    if (!browsingGames.current) settleGame();
                  }}
                  onClickSelected={settleGame}
                >
                  {game.name}
                </Choice>
              ))}
            </div>
          )}
          <button
            type="button"
            aria-expanded={showAddGame}
            className={cn(
              "inline-flex min-h-11 items-center text-sm font-semibold text-[var(--color-teal)]",
              noMatch &&
                !showAddGame &&
                "rounded-xl border border-[var(--color-teal)] px-4",
            )}
            onClick={() => {
              setAddName(query.trim());
              setShowAddGame((v) => !v);
            }}
          >
            {showAddGame
              ? "Cancel new game"
              : noMatch
                ? `Add “${query.trim()}”`
                : "Can’t find it? Add a game"}
          </button>

          {showAddGame && bggEnabled && (
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4 space-y-3">
              <p className="text-sm text-[var(--color-muted)]">
                Find it on BoardGameGeek, or add it by hand below.
              </p>
              <PickGameFromBgg
                key={addName}
                initialQuery={addName}
                onPicked={addPickedGame}
              />
            </div>
          )}

          {showAddGame && (
            <form
              onSubmit={onAddGame}
              className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4 space-y-3"
            >
              <div>
                <Label htmlFor="new-name">Game name</Label>
                <Input
                  id="new-name"
                  name="name"
                  required
                  key={addName}
                  defaultValue={addName}
                />
              </div>
              <div>
                <Label htmlFor="category">Category</Label>
                <select
                  id="category"
                  name="category"
                  className="w-full h-11 rounded-xl border border-[var(--color-field-border)] bg-[var(--color-panel)] px-3"
                  defaultValue="Board game"
                >
                  {GAME_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="description">Description (optional)</Label>
                <Input id="description" name="description" />
              </div>
              <FormError>{addGameError}</FormError>
              <Button type="submit" disabled={addingGame}>
                {addingGame ? "Adding…" : "Add to catalog"}
              </Button>
            </form>
          )}
        </ChoiceGroup>
      )}

      <form id={FORM_ID} onSubmit={onSubmit} noValidate className="space-y-4 sm:space-y-6">
        {showPlayers ? (
          <ChoiceGroup id="field-players" legend="Who played?">
            {fieldError("players")}
            <p className="text-sm text-[var(--color-muted)]">
              {members.length < 2
                ? "Add everyone at the table. They can join the group later."
                : "Tap anyone who isn’t playing to leave them out."}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {rosterMembers.map((member) => playerChoice(member, false))}
            </div>
            {guestMembers.length > 0 && (
              <div className="pt-2">
                <p className="text-sm text-[var(--color-muted)] mb-2">
                  Guests (tap anyone who’s here tonight)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {guestMembers.map((member) => playerChoice(member, true))}
                </div>
              </div>
            )}
            {showAddGuest ? (
              <div className="space-y-2">
                <Label htmlFor="guest-name">Player’s name</Label>
                <div className="flex gap-2">
                  <Input
                    id="guest-name"
                    value={guestName}
                    maxLength={80}
                    autoComplete="off"
                    autoCapitalize="words"
                    enterKeyHint="done"
                    aria-invalid={guestError ? true : undefined}
                    onChange={(e) => {
                      edited();
                      setGuestError(null);
                      setGuestName(e.target.value);
                    }}
                    onKeyDown={(e) => {
                      // Enter adds the guest; only the button saves the game.
                      if (e.key !== "Enter") return;
                      e.preventDefault();
                      void onAddGuest();
                    }}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    className="shrink-0"
                    disabled={addingGuest}
                    onClick={onAddGuest}
                  >
                    {addingGuest ? "Adding…" : "Add"}
                  </Button>
                </div>
                <FormError>{guestError}</FormError>
              </div>
            ) : (
              <button
                type="button"
                className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--color-teal)]"
                onClick={() => {
                  setShowAddGuest(true);
                  focusSoon("guest-name");
                }}
              >
                Someone missing? Add a guest
              </button>
            )}
            {selected.length >= 2 && (
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                disabled={addingGuest}
                onClick={settlePlayers}
              >
                Done: {selected.length} playing
              </Button>
            )}
          </ChoiceGroup>
        ) : (
          <SettledRow
            id="change-players"
            label={`${selected.length} playing`}
            value={selectedMembers.map((m) => m.displayName).join(", ")}
            onChange={() => {
              setShowPlayers(true);
              focusSoon("field-players");
            }}
          />
        )}
        {playerCountWarning && (
          <p className="rounded-xl border border-[var(--color-amber)]/40 px-3 py-2 text-sm text-[var(--color-amber)]">
            {playerCountWarning}
          </p>
        )}

        <div className="space-y-4">
          {showModes ? (
            <ChoiceGroup id="field-mode" legend="How was the winner decided?">
              <div className="flex flex-wrap gap-2">
                {OUTCOME_MODES.map((mode) => (
                  <Choice
                    key={mode}
                    type="radio"
                    name="mode"
                    tone="cyan"
                    checked={outcomeMode === mode}
                    onChange={() => changeMode(mode)}
                  >
                    {outcomeModeLabel(mode)}
                  </Choice>
                ))}
              </div>
              <p className="text-xs text-[var(--color-muted)]">
                {OUTCOME_HELP[outcomeMode]} Remembers the last mode you used for
                this game.
              </p>
            </ChoiceGroup>
          ) : (
            <SettledRow
              label="Scoring"
              value={outcomeModeLabel(outcomeMode)}
              onChange={() => {
                setShowModes(true);
                focusSoon("field-mode");
              }}
            />
          )}

          {outcomeMode === "winner" && (
            <ChoiceGroup id="field-outcome" legend="Who won?">
              {fieldError("outcome")}
              <div className="grid grid-cols-2 gap-2">
                {selectedMembers.map((member) => (
                  <Choice
                    key={member.id}
                    type="checkbox"
                    name="winner"
                    tone="accent"
                    shape="card"
                    className="min-h-12 gap-2 py-1.5"
                    checked={winnerIds.includes(member.id)}
                    onChange={() => toggleWinner(member.id)}
                  >
                    <Avatar name={member.displayName} color={member.avatarColor} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-base">
                      {member.displayName}
                    </span>
                    {winnerIds.includes(member.id) && <Crown className="h-3.5 w-[1.3rem] text-current" />}
                  </Choice>
                ))}
              </div>
              <p className="text-xs text-[var(--color-muted)]">
                Tap more than one for a tie.
              </p>
            </ChoiceGroup>
          )}

          {isScoreMode(outcomeMode) && (
            <ChoiceGroup id="field-outcome" legend="Scores">
              {fieldError("outcome")}
              <div className="space-y-2">
                {selectedMembers.map((member, i) => {
                  // A lone minus is the start of a number, not a mistake,
                  // until someone tries to save it.
                  const unreadable =
                    Number.isNaN(typedScores[member.id]) &&
                    (scores[member.id]?.trim() !== "-" || problem?.field === "outcome");
                  const next = selectedMembers[i + 1];
                  return (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-3"
                    >
                      <label
                        htmlFor={`score-${member.id}`}
                        className="flex min-w-0 flex-1 items-center gap-3 font-medium"
                      >
                        <Avatar
                          name={member.displayName}
                          color={member.avatarColor}
                          size="sm"
                        />
                        <span className="truncate">
                          <span className="sr-only">Score for </span>
                          {member.displayName}
                        </span>
                      </label>
                      <div className="relative w-36 shrink-0">
                        <Input
                          id={`score-${member.id}`}
                          className={cn(
                            "pl-12 text-right tabular-nums",
                            unreadable && "!border-[var(--color-danger)]",
                          )}
                          inputMode="decimal"
                          autoComplete="off"
                          enterKeyHint={next ? "next" : "done"}
                          aria-invalid={unreadable || undefined}
                          value={scores[member.id] ?? ""}
                          onChange={(e) => setScore(member.id, e.target.value)}
                          onKeyDown={(e) => {
                            // Enter moves down the list; only the button saves.
                            if (e.key !== "Enter") return;
                            e.preventDefault();
                            if (next) document.getElementById(`score-${next.id}`)?.focus();
                            else e.currentTarget.blur();
                          }}
                        />
                        {/* Phone number pads have no minus key. */}
                        <button
                          type="button"
                          // Keyboards can type a minus, so Tab goes score to score.
                          tabIndex={-1}
                          aria-label={`${member.displayName}’s score is below zero`}
                          aria-pressed={isNegative(scores[member.id])}
                          onClick={() => {
                            setScore(member.id, flipSign(scores[member.id]));
                            document.getElementById(`score-${member.id}`)?.focus();
                          }}
                          className="absolute left-0 top-0 flex h-11 w-11 items-center justify-center rounded-l-xl border border-transparent text-[var(--color-ink-soft)] hover:text-[var(--color-ink)] aria-pressed:bg-[var(--color-cyan)]/20 aria-pressed:text-[var(--color-ink)]"
                        >
                          <PlusMinus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              {tiedBest.length > 1 ? (
                <ChoiceGroup
                  legend="Tied for the best score"
                  className="rounded-2xl border border-[var(--color-border)] px-4 pb-4"
                >
                  <div className="flex flex-wrap gap-2">
                    {tiedBest.map((id) => (
                      <Choice
                        key={id}
                        type="checkbox"
                        name="winner"
                        tone="accent"
                        checked={winnerIds.includes(id)}
                        onChange={() => toggleWinner(id)}
                      >
                        {nameOf(id)}
                      </Choice>
                    ))}
                  </div>
                  <p className="text-xs text-[var(--color-muted)]">
                    Keep everyone for a shared win, or tap to break the tie.
                  </p>
                </ChoiceGroup>
              ) : (
                <p className="text-sm text-[var(--color-ink-soft)]" aria-live="polite">
                  {tiedBest.length === 1
                    ? `${nameOf(tiedBest[0]!)} wins with ${typedScores[tiedBest[0]!]}.`
                    : outcomeMode === "low_score"
                      ? "The lowest score wins."
                      : "The highest score wins."}
                </p>
              )}
            </ChoiceGroup>
          )}

          {outcomeMode === "place" && (
            <ChoiceGroup id="field-outcome" legend="Finishing order">
              {fieldError("outcome")}
              <FinishOrder
                players={selectedMembers}
                order={finish.order}
                tied={finish.tied}
                onChange={(order, tied) => {
                  edited();
                  setFinish({ order, tied });
                }}
              />
            </ChoiceGroup>
          )}

          {outcomeMode === "team" && (
            <div id="field-outcome" tabIndex={-1} className="scroll-mt-20 space-y-4 outline-none">
              {fieldError("outcome")}
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium">Teams</p>
                <div className="flex items-center gap-2 text-sm">
                  <button
                    type="button"
                    aria-label="Remove a team"
                    disabled={teamCount <= 2}
                    onClick={() => {
                      edited();
                      const removed = teamCount;
                      const moved = teamNames(removed);
                      if (moved.length > 0) {
                        setTeamMoves(`${joinNames(moved)} moved to ${teamLabel(1)}.`);
                      }
                      setTeamCount(teamCount - 1);
                      setTeams((prev) => {
                        const next = { ...prev };
                        for (const [id, t] of Object.entries(next)) {
                          if (t === removed) next[id] = 1;
                        }
                        return next;
                      });
                      if (winningTeam === removed) setWinningTeam(null);
                    }}
                    className="inline-flex min-h-11 items-center rounded-full border border-[var(--color-border)] px-4 disabled:opacity-40"
                  >
                    <Minus />Team
                  </button>
                  <button
                    type="button"
                    aria-label="Add a team"
                    disabled={teamCount >= MAX_TEAMS}
                    onClick={() => {
                      edited();
                      setTeamCount(teamCount + 1);
                    }}
                    className="inline-flex min-h-11 items-center rounded-full border border-[var(--color-border)] px-4 disabled:opacity-40"
                  >
                    <Plus />Team
                  </button>
                </div>
              </div>
              <p role="status" className="text-sm font-medium empty:hidden">
                {teamMoves}
              </p>
              <div className="space-y-2">
                {selectedMembers.map((member) => (
                  <fieldset
                    key={member.id}
                    className="flex min-w-0 flex-wrap items-center justify-between gap-2"
                  >
                    <legend className="sr-only">{`${member.displayName}’s team`}</legend>
                    <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                      <Avatar
                        name={member.displayName}
                        color={member.avatarColor}
                        size="sm"
                      />
                      <span className="truncate">{member.displayName}</span>
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {teamsInUse.map((t) => (
                        <Choice
                          key={t}
                          type="radio"
                          name={`team-${member.id}`}
                          shape="dot"
                          tone="cyan"
                          aria-label={teamLabel(t)}
                          checked={teams[member.id] === t}
                          onChange={() => {
                            edited();
                            setTeams((prev) => ({ ...prev, [member.id]: t }));
                          }}
                        >
                          {String.fromCharCode(64 + t)}
                        </Choice>
                      ))}
                    </div>
                  </fieldset>
                ))}
              </div>
              <ChoiceGroup legend="Winning team">
                <div className="flex flex-wrap gap-2">
                  {teamsInUse
                    .filter((t) => teamNames(t).length > 0)
                    .map((t) => (
                      <Choice
                        key={t}
                        type="radio"
                        name="winningTeam"
                        shape="card"
                        tone="accent"
                        checked={winningTeam === t}
                        onChange={() => {
                          edited();
                          setWinningTeam(t);
                        }}
                      >
                        <span>
                          <span className="block font-bold">{teamLabel(t)}</span>
                          <span className="block text-xs font-medium">
                            {teamNames(t).join(", ")}
                          </span>
                        </span>
                      </Choice>
                    ))}
                </div>
              </ChoiceGroup>
            </div>
          )}

          {outcomeMode === "coop" && (
            <ChoiceGroup id="field-outcome" legend="How did the group do?">
              {fieldError("outcome")}
              <div className="flex flex-wrap gap-2">
                {(["won", "lost"] as const).map((r) => (
                  <Choice
                    key={r}
                    type="radio"
                    name="coop"
                    tone={r === "won" ? "teal" : "quiet"}
                    checked={coopResult === r}
                    onChange={() => {
                      edited();
                      setCoopResult(r);
                    }}
                  >
                    {r === "won" ? "We won" : "The game won"}
                  </Choice>
                ))}
              </div>
              {/* The scoring choices say this too, while they're open. */}
              {!showModes && (
                <p className="text-xs text-[var(--color-muted)]">{COOP_STATS}</p>
              )}
            </ChoiceGroup>
          )}

        </div>

        {showDate ? (
          <div id="field-playedAt" className="scroll-mt-20">
            <Label htmlFor="playedAt">When did you play?</Label>
            <Input
              id="playedAt"
              type="datetime-local"
              required
              aria-invalid={problem?.field === "playedAt" || undefined}
              value={playedAt}
              onChange={(e) => {
                edited();
                setPlayedAt(e.target.value);
                if (isInFuture(e.target.value)) {
                  setProblem({ field: "playedAt", message: FUTURE_DATE });
                }
              }}
            />
            <div className="mt-2">{fieldError("playedAt")}</div>
          </div>
        ) : (
          <SettledRow
            label="Played"
            value={playedNow ? "Now" : readableTime(playedAt)}
            onChange={() => {
              if (playedNow) {
                setPlayedAt(toLocalInputValue(new Date()));
                setPlayedNow(false);
              }
              setShowDate(true);
              focusSoon("playedAt");
            }}
          />
        )}

        <details
          open={hasExtras || undefined}
          className="group rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)]"
        >
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between rounded-2xl px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            Add a note or photo
            <svg
              aria-hidden
              width="14"
              height="14"
              viewBox="0 0 14 14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-[var(--color-muted)] transition-transform group-open:rotate-180"
            >
              <path d="M2 5l5 5 5-5" />
            </svg>
          </summary>
          <div className="space-y-4 px-4 pb-4 pt-2">
            <div>
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                aria-describedby="notes-hint"
                maxLength={1000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <p id="notes-hint" className="mt-1 text-xs text-[var(--color-muted)]">
                Anything worth remembering, such as house rules. Shows on the
                game’s page only.
              </p>
            </div>
            <div>
              <Label htmlFor="highlightNote">Highlight</Label>
              <Textarea
                id="highlightNote"
                aria-describedby="highlightNote-hint"
                maxLength={2000}
                value={highlightNote}
                onChange={(e) => setHighlightNote(e.target.value)}
                placeholder="Best comeback of the night…"
              />
              <p id="highlightNote-hint" className="mt-1 text-xs text-[var(--color-muted)]">
                The moment of the game. Shows with the photo, on the game’s page
                and that night’s page.
              </p>
            </div>
            <PhotoInput
              id="highlightImage"
              photo={photo}
              onChange={setPhoto}
              onBusyChange={setPhotoBusy}
              hint={
                initial?.hasPhoto
                  ? "This game already has a photo. A new one replaces it."
                  : "Shown with the highlight on the game’s page."
              }
            />
          </div>
        </details>

      </form>
      </div>

        {/* Stays in reach above the phone's menu while the form scrolls. With
            room to spare it moves beside the form, clear of the choices. */}
        <div className="sticky bottom-[calc(var(--bottom-nav)+0.5rem)] z-20 mt-8 space-y-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel-elevated)] p-2 pl-4 shadow-[0_8px_28px_rgba(0,0,0,0.3)] md:bottom-4 lg:bottom-auto lg:top-24 lg:mt-0 lg:self-start lg:p-4">
          {problem?.field === "save" && (
            <FormError className="mr-2 mt-2">{problem.message}</FormError>
          )}
          {askMissing && missing.length > 0 ? (
            <div role="alert" className="space-y-2 py-1 pr-2">
              <p className="text-sm">
                {isScoreMode(outcomeMode) ? "No score for " : "No place for "}
                <strong>{joinNames(missing.map(nameOf))}</strong>.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  onClick={() => {
                    setAskMissing(false);
                    document.getElementById("field-outcome")?.scrollIntoView({ block: "start" });
                    document
                      .getElementById(
                        isScoreMode(outcomeMode) ? `score-${missing[0]}` : "field-outcome",
                      )
                      ?.focus({ preventScroll: true });
                  }}
                >
                  {isScoreMode(outcomeMode) ? "Add scores" : "Finish the order"}
                </Button>
                <Button type="button" variant="secondary" onClick={save}>
                  Save anyway
                </Button>
              </div>
            </div>
          ) : (
            <div
              className={cn(
                "flex items-center justify-between gap-x-3 gap-y-1 lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-y-3",
                initial && "flex-wrap",
              )}
            >
              <p
                className={cn(
                  "min-w-0 flex-1 text-sm leading-snug lg:flex-none lg:basis-auto",
                  initial && "basis-full sm:basis-0",
                )}
              >
                {resultLine ? (
                  <>
                    <span className="block truncate text-xs text-[var(--color-muted)]">
                      {currentGame?.name}
                    </span>
                    <span className="line-clamp-2 font-semibold">{resultLine}</span>
                  </>
                ) : (
                  <span className="text-[var(--color-ink-soft)]">{blocker?.hint}</span>
                )}
              </p>
              {initial && (
                <Link
                  href={`/history/${initial.id}`}
                  className="ml-auto inline-flex min-h-11 items-center px-3 lg:order-last lg:mx-auto text-sm font-semibold text-[var(--color-ink-soft)]"
                >
                  Cancel
                </Link>
              )}
              <Button type="submit" form={FORM_ID} size="lg" disabled={pending || photoBusy} className="shrink-0">
                {pending
                  ? "Saving…"
                  : initial
                    ? "Save changes"
                    : "Record this game"}
              </Button>
            </div>
          )}
        </div>
      {confirmDialog}
    </div>
  );
}
