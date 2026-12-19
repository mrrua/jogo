import Link from "next/link";
import {
  AdminHeader,
  Badge,
  FilterLinks,
  Pager,
  SearchBox,
  When,
  withParams,
} from "@/components/admin/admin-ui";
import { FormSuccess } from "@/components/ui/form-message";
import { requireAdmin } from "@/lib/admin";
import { searchUsers } from "@/lib/admin-data";

export const metadata = { title: "Accounts" };

type Props = {
  searchParams: Promise<{ q?: string; filter?: string; page?: string; deleted?: string }>;
};

export default async function AdminUsersPage({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const filter = sp.filter === "suspended" ? "suspended" : "all";
  const r = await searchUsers({ q: sp.q, filter, page: sp.page });
  const href = (params: Record<string, string | number | undefined>) =>
    withParams("/admin/users", {
      q: r.q,
      filter: filter === "all" ? undefined : filter,
      ...params,
    });

  return (
    <>
      <AdminHeader eyebrow="Admin" title="Accounts">
        Find someone by name, email or card username.
      </AdminHeader>

      {sp.deleted && <FormSuccess>Account deleted.</FormSuccess>}

      <div className="space-y-3">
        <SearchBox
          action="/admin/users"
          q={r.q}
          placeholder="Name, email or @username"
          hidden={{ filter: filter === "all" ? undefined : filter }}
        />
        <FilterLinks
          current={filter}
          options={[
            { value: "all", label: "All" },
            { value: "suspended", label: "Suspended" },
          ]}
          href={(v) => href({ filter: v === "all" ? undefined : v, page: undefined })}
        />
      </div>

      <Pager
        page={r.page}
        pages={r.pages}
        total={r.total}
        noun="account"
        href={(p) => href({ page: p })}
      />

      {r.users.length === 0 ? (
        <p className="text-[var(--color-muted)]">No accounts match.</p>
      ) : (
        <ul className="divide-y divide-[var(--color-border)] rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)]">
          {r.users.map((u) => {
            const usernames = u.memberships
              .map((m) => m.publicUsername)
              .filter((n): n is string => !!n);
            const hidden = u.memberships.some((m) => m.publicHiddenAt);
            return (
              <li key={u.id}>
                <Link
                  href={`/admin/users/${u.id}`}
                  className="flex flex-col gap-1 px-4 py-3 hover:bg-[var(--color-tint)] sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{u.name}</span>
                    <span className="block truncate text-sm text-[var(--color-muted)]">
                      {u.email}
                      {usernames.length > 0 && ` · ${usernames.map((n) => `@${n}`).join(", ")}`}
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-muted)] sm:justify-end">
                    {u.bannedAt && <Badge tone="danger">Suspended</Badge>}
                    {hidden && <Badge tone="danger">Card taken down</Badge>}
                    <span>
                      {u._count.memberships} group{u._count.memberships === 1 ? "" : "s"}
                    </span>
                    <span>
                      Joined <When date={u.createdAt} />
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
