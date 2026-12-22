import Link from "next/link";
import {
  AdminHeader,
  Badge,
  FilterLinks,
  Pager,
  Panel,
  SearchBox,
  When,
  withParams,
} from "@/components/admin/admin-ui";
import { FormSuccess } from "@/components/ui/form-message";
import { requireAdmin } from "@/lib/admin";
import { getCatalogDuplicates, searchGames } from "@/lib/admin-data";
import { ArrowRight } from "@/components/ui/icons";

export const metadata = { title: "Games" };

const FILTERS = [
  { value: "all", label: "All" },
  { value: "no-bgg", label: "Not on BoardGameGeek" },
  { value: "unplayed", label: "Never played" },
  { value: "duplicates", label: "Likely duplicates" },
];

type Props = {
  searchParams: Promise<{ q?: string; filter?: string; page?: string; deleted?: string }>;
};

export default async function AdminGamesPage({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const filter = FILTERS.some((f) => f.value === sp.filter) ? sp.filter! : "all";
  const href = (params: Record<string, string | number | undefined>) =>
    withParams("/admin/games", {
      q: sp.q?.trim(),
      filter: filter === "all" ? undefined : filter,
      ...params,
    });

  return (
    <>
      <AdminHeader eyebrow="Admin" title="Games">
        The shared catalog, across every group.
      </AdminHeader>

      {sp.deleted && <FormSuccess>Game deleted.</FormSuccess>}

      <div className="space-y-3">
        {filter !== "duplicates" && (
          <SearchBox
            action="/admin/games"
            q={sp.q?.trim() ?? ""}
            placeholder="Game name or BGG id"
            hidden={{ filter: filter === "all" ? undefined : filter }}
          />
        )}
        <FilterLinks
          current={filter}
          options={FILTERS}
          href={(v) =>
            withParams("/admin/games", {
              q: v === "duplicates" ? undefined : sp.q?.trim(),
              filter: v === "all" ? undefined : v,
            })
          }
        />
      </div>

      {filter === "duplicates" ? <Duplicates /> : <GameList sp={sp} filter={filter} href={href} />}
    </>
  );
}

async function GameList({
  sp,
  filter,
  href,
}: {
  sp: { q?: string; page?: string };
  filter: string;
  href: (params: Record<string, string | number | undefined>) => string;
}) {
  const r = await searchGames({ q: sp.q, filter, page: sp.page });
  return (
    <>
      <Pager page={r.page} pages={r.pages} total={r.total} noun="game" href={(p) => href({ page: p })} />
      {r.games.length === 0 ? (
        <p className="text-[var(--color-muted)]">No games match.</p>
      ) : (
        <ul className="divide-y divide-[var(--color-border)] rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)]">
          {r.games.map((g) => (
            <li key={g.id}>
              <Link
                href={`/admin/games/${g.id}`}
                className="flex flex-col gap-1 px-4 py-3 hover:bg-[var(--color-tint)] sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold">
                    {g.name}
                    {g.yearPublished ? (
                      <span className="font-normal text-[var(--color-muted)]"> ({g.yearPublished})</span>
                    ) : null}
                  </span>
                  <span className="block truncate text-sm text-[var(--color-muted)]">
                    {g.category}
                    {g.ownerGroup ? ` · added by ${g.ownerGroup.name}` : ""}
                  </span>
                </span>
                <span className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-muted)] sm:justify-end">
                  {g.bggId ? <Badge tone="info">BGG #{g.bggId}</Badge> : <Badge>Not on BGG</Badge>}
                  <span>
                    {g._count.sessions} play{g._count.sessions === 1 ? "" : "s"}
                  </span>
                  <span>
                    Added <When date={g.createdAt} />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

async function Duplicates() {
  const pairs = await getCatalogDuplicates();
  return (
    <Panel
      title="Likely duplicates"
      description="Games with near-identical names, the less played one first. Two different BoardGameGeek games are never listed."
    >
      {pairs.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)]">No likely duplicates. Nice and tidy.</p>
      ) : (
        <ul className="divide-y divide-[var(--color-border)]">
          {pairs.map(({ keep, merge }) => (
            <li key={`${merge.id}-${keep.id}`} className="flex flex-wrap items-center gap-2 py-3 text-sm">
              <Link href={`/admin/games/${merge.id}`} className="font-semibold text-[var(--color-teal)] hover:underline">
                {merge.name}
              </Link>
              <span className="text-[var(--color-muted)]">
                ({merge.plays} play{merge.plays === 1 ? "" : "s"})
              </span>
              <span aria-hidden><ArrowRight className="h-4 w-4" /></span>
              <span className="sr-only">probably the same as</span>
              <Link href={`/admin/games/${keep.id}`} className="font-semibold hover:underline">
                {keep.name}
              </Link>
              <span className="text-[var(--color-muted)]">
                ({keep.plays} play{keep.plays === 1 ? "" : "s"})
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
