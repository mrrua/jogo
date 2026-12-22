import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { AdminActionButton, AdminForm, MergeGamePicker } from "@/components/admin/admin-controls";
import { AdminHeader, Badge, LogList, Panel } from "@/components/admin/admin-ui";
import { FormSuccess } from "@/components/ui/form-message";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { requireAdmin } from "@/lib/admin";
import {
  deleteGameAdminAction,
  mergeGameAdminAction,
  unlinkBggAdminAction,
  updateGameAdminAction,
} from "@/lib/admin-actions";
import { getAdminGame } from "@/lib/admin-data";
import { isLikelyDuplicate } from "@/lib/game-similarity";
import { GAME_CATEGORIES } from "@/lib/validations";
import { ArrowLeft } from "@/components/ui/icons";

export const metadata = { title: "Game" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ merged?: string }>;
};

const selectClass =
  "w-full h-11 rounded-xl border border-[var(--color-field-border)] bg-[var(--color-sand-deep)] px-3 text-[var(--color-ink)] outline-none focus:border-[var(--color-teal)]";

export default async function AdminGamePage({ params, searchParams }: Props) {
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const data = await getAdminGame(id);
  if (!data) notFound();
  const { game, plays, ratings, groups, catalog, history } = data;
  const suggestedIds = catalog.filter((g) => isLikelyDuplicate(game.name, g.name)).map((g) => g.id);
  const categories: string[] = [...GAME_CATEGORIES];
  if (!categories.includes(game.category)) categories.push(game.category);

  return (
    <>
      <p className="text-sm">
        <Link href="/admin/games" className="text-[var(--color-teal)] hover:underline">
          <ArrowLeft />Games
        </Link>
      </p>
      <AdminHeader eyebrow="Game" title={game.name}>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {game.bggId ? (
            <a
              href={`https://boardgamegeek.com/boardgame/${game.bggId}`}
              target="_blank"
              rel="noreferrer"
            >
              <Badge tone="info">BGG #{game.bggId}</Badge>
            </a>
          ) : (
            <Badge>Not on BoardGameGeek</Badge>
          )}
          <span>
            {plays} play{plays === 1 ? "" : "s"} in {groups.length} group{groups.length === 1 ? "" : "s"}
          </span>
          <span>· {ratings} rating{ratings === 1 ? "" : "s"}</span>
          <span>· added {format(game.createdAt, "d MMM yyyy")}</span>
          {game.ownerGroup && (
            <span>
              · by{" "}
              <Link href={`/admin/groups/${game.ownerGroup.id}`} className="text-[var(--color-teal)] hover:underline">
                {game.ownerGroup.name}
              </Link>
            </span>
          )}
          <Link href={`/games/${game.id}`} className="text-[var(--color-teal)] hover:underline">
            · Open in Jogo
          </Link>
        </div>
      </AdminHeader>

      {sp.merged && (
        <FormSuccess>
          Merged. {sp.merged} play{sp.merged === "1" ? "" : "s"} moved here.
        </FormSuccess>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title="Details"
          description="Every group sees these. A rename also changes the name on past games."
        >
          <AdminForm action={updateGameAdminAction.bind(null, game.id)} submitLabel="Save">
            <div>
              <Label htmlFor="game-name">Name</Label>
              <Input id="game-name" name="name" defaultValue={game.name} maxLength={120} required />
            </div>
            <div>
              <Label htmlFor="game-category">Category</Label>
              <select id="game-category" name="category" defaultValue={game.category} className={selectClass}>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="game-min">Min players</Label>
                <Input id="game-min" name="minPlayers" type="number" min={1} defaultValue={game.minPlayers ?? ""} />
              </div>
              <div>
                <Label htmlFor="game-max">Max players</Label>
                <Input id="game-max" name="maxPlayers" type="number" min={1} defaultValue={game.maxPlayers ?? ""} />
              </div>
            </div>
            <div>
              <Label htmlFor="game-description">Description</Label>
              <Textarea
                id="game-description"
                name="description"
                rows={5}
                maxLength={5000}
                defaultValue={game.description ?? ""}
              />
            </div>
          </AdminForm>
        </Panel>

        <div className="space-y-6">
          <Panel title="Played by">
            {groups.length === 0 ? (
              <p className="text-sm text-[var(--color-muted)]">Nobody has played it yet.</p>
            ) : (
              <ul className="divide-y divide-[var(--color-border)] text-sm">
                {groups.map((g) => (
                  <li key={g.id} className="flex items-center justify-between gap-3 py-2">
                    <Link href={`/admin/groups/${g.id}`} className="truncate text-[var(--color-teal)] hover:underline">
                      {g.name}
                    </Link>
                    <span className="shrink-0 text-[var(--color-muted)]">
                      {g.plays} play{g.plays === 1 ? "" : "s"}
                      {g.lastPlayed ? ` · last ${format(g.lastPlayed, "d MMM yyyy")}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {game.bggId && (
            <Panel
              title="BoardGameGeek"
              description="Unlink if it points at the wrong game. Its BGG details and picture are cleared; a group owner can link it again from the game's page."
            >
              <AdminActionButton
                action={unlinkBggAdminAction.bind(null, game.id)}
                label="Unlink from BoardGameGeek"
                confirm={{
                  title: "Unlink from BoardGameGeek?",
                  message: "Its BGG details and picture are cleared for every group.",
                  label: "Unlink",
                  danger: true,
                }}
              />
            </Panel>
          )}
        </div>
      </div>

      <Panel
        title="Merge into another game"
        description={
          plays > 0
            ? `For duplicates and typos. All ${plays} play${plays === 1 ? "" : "s"}, from every group, move to the game you pick, and this one is deleted.`
            : "For duplicates and typos. Nobody has played this one, so you can also just delete it."
        }
      >
        <MergeGamePicker
          sourceName={game.name}
          plays={plays}
          catalog={catalog}
          suggestedIds={suggestedIds}
          action={mergeGameAdminAction.bind(null, game.id)}
        />
      </Panel>

      {plays === 0 && (
        <Panel title="Delete game" danger description="Only games nobody has played can be deleted.">
          <AdminActionButton
            action={deleteGameAdminAction.bind(null, game.id)}
            label="Delete game"
            pendingLabel="Deleting…"
            variant="danger"
            confirm={{
              title: `Delete ${game.name}?`,
              message: "It's removed from the catalog for every group.",
              label: "Delete",
              danger: true,
            }}
          />
        </Panel>
      )}

      <Panel title="Admin history">
        <LogList entries={history} empty="No admin changes to this game." />
      </Panel>
    </>
  );
}
