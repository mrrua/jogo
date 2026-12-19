import Link from "next/link";
import { AdminHeader, Pager, SearchBox, When, withParams } from "@/components/admin/admin-ui";
import { requireAdmin } from "@/lib/admin";
import { searchGroups } from "@/lib/admin-data";

export const metadata = { title: "Groups" };

type Props = { searchParams: Promise<{ q?: string; page?: string }> };

export default async function AdminGroupsPage({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const r = await searchGroups({ q: sp.q, page: sp.page });

  return (
    <>
      <AdminHeader eyebrow="Admin" title="Groups">
        Find a group by its name or its owner&apos;s email.
      </AdminHeader>

      <SearchBox action="/admin/groups" q={r.q} placeholder="Group name or owner email" />

      <Pager
        page={r.page}
        pages={r.pages}
        total={r.total}
        noun="group"
        href={(p) => withParams("/admin/groups", { q: r.q, page: p })}
      />

      {r.groups.length === 0 ? (
        <p className="text-[var(--color-muted)]">No groups match.</p>
      ) : (
        <ul className="divide-y divide-[var(--color-border)] rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)]">
          {r.groups.map((g) => (
            <li key={g.id}>
              <Link
                href={`/admin/groups/${g.id}`}
                className="flex flex-col gap-1 px-4 py-3 hover:bg-[var(--color-tint)] sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{g.name}</span>
                  <span className="block truncate text-sm text-[var(--color-muted)]">
                    Owner: {g.owner.name} · {g.owner.email}
                  </span>
                </span>
                <span className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-muted)] sm:justify-end">
                  <span>
                    {g._count.members} member{g._count.members === 1 ? "" : "s"}
                  </span>
                  <span>
                    {g._count.sessions} game{g._count.sessions === 1 ? "" : "s"}
                  </span>
                  <span>
                    {g.sessions[0] ? (
                      <>
                        last played <When date={g.sessions[0].playedAt} />
                      </>
                    ) : (
                      <>
                        created <When date={g.createdAt} />
                      </>
                    )}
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
