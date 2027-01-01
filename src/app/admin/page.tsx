import { headers } from "next/headers";
import Link from "next/link";
import { AdminHeader, Badge, LogList, Panel, When } from "@/components/admin/admin-ui";
import { requireAdmin } from "@/lib/admin";
import { getAdminOverview } from "@/lib/admin-data";
import { clientIp } from "@/lib/client-ip";
import { ArrowRight } from "@/components/ui/icons";

export const metadata = { title: "Overview" };

export default async function AdminOverviewPage() {
  await requireAdmin();
  const o = await getAdminOverview();
  const you = clientIp(await headers());

  return (
    <>
      <AdminHeader eyebrow="Admin" title="Overview">
        How Jogo is doing, and who just joined.
      </AdminHeader>

      <div className="grid gap-3 sm:grid-cols-3">
        {o.tiles.map((t) => (
          <div
            key={t.label}
            className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4"
          >
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-muted)]">
              {t.label}
            </p>
            <p className="stat-number mt-1 text-4xl">{t.total.toLocaleString()}</p>
            <p className="mt-1 text-sm text-[var(--color-ink-soft)]">
              <span className="font-semibold text-[var(--color-teal)]">+{t.d7.toLocaleString()}</span>{" "}
              in 7 days ·{" "}
              <span className="font-semibold">+{t.d30.toLocaleString()}</span> in 30 days
            </p>
          </div>
        ))}
      </div>

      {o.openMessages > 0 && (
        <Link
          href="/admin/messages"
          className="flex items-center justify-between gap-3 rounded-3xl border border-[var(--color-teal)]/50 bg-[var(--color-panel)] px-5 py-4 hover:border-[var(--color-teal)]"
        >
          <span className="font-semibold">
            {o.openMessages} open message{o.openMessages === 1 ? "" : "s"} from the Contact page
          </span>
          <span className="font-bold text-[var(--color-teal)]">Read<ArrowRight /></span>
        </Link>
      )}

      <p className="text-sm text-[var(--color-muted)]">
        {o.games.toLocaleString()} games in the catalog ·{" "}
        {o.publicCards.toLocaleString()} public player cards ·{" "}
        {o.suspended > 0 ? (
          <Link href="/admin/users?filter=suspended" className="text-[var(--color-teal)] hover:underline">
            {o.suspended} suspended account{o.suspended === 1 ? "" : "s"}
          </Link>
        ) : (
          "no suspended accounts"
        )}
      </p>

      <p className="break-words text-sm text-[var(--color-muted)]">
        {you
          ? `Sign-in limits see you as ${you.ip} (from ${you.source}). That should be your own public address, and change on another network.`
          : "Sign-in limits can’t see visitors’ addresses, so everyone shares one limit. Set CLIENT_IP_SOURCE (see the README)."}
      </p>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title="Newest accounts"
          description="A run of sign-ups with no groups can be spam."
        >
          <ul className="divide-y divide-[var(--color-border)]">
            {o.newestUsers.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <Link href={`/admin/users/${u.id}`} className="min-w-0 hover:underline">
                  <span className="block truncate font-semibold">{u.name}</span>
                  <span className="block truncate text-[var(--color-muted)]">{u.email}</span>
                </Link>
                <span className="flex shrink-0 flex-col items-end gap-1 text-xs text-[var(--color-muted)]">
                  <When date={u.createdAt} />
                  {u.bannedAt ? (
                    <Badge tone="danger">Suspended</Badge>
                  ) : u._count.memberships === 0 ? (
                    <Badge>No group</Badge>
                  ) : (
                    <span>
                      {u._count.memberships} group{u._count.memberships === 1 ? "" : "s"}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <Link href="/admin/users" className="text-sm font-semibold text-[var(--color-teal)]">
            All accounts<ArrowRight />
          </Link>
        </Panel>

        <Panel title="Recent admin activity">
          <LogList entries={o.recentActions} empty="No admin changes yet." />
          {o.recentActions.length > 0 && (
            <Link href="/admin/log" className="text-sm font-semibold text-[var(--color-teal)]">
              Full log<ArrowRight />
            </Link>
          )}
        </Panel>
      </div>
    </>
  );
}
