import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { AdminForm } from "@/components/admin/admin-controls";
import { AdminHeader, Badge, LogList, Panel, When } from "@/components/admin/admin-ui";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requireAdmin } from "@/lib/admin";
import { renameGroupAdminAction, transferGroupAdminAction } from "@/lib/admin-actions";
import { getAdminGroup } from "@/lib/admin-data";
import { ArrowLeft } from "@/components/ui/icons";

export const metadata = { title: "Group" };

type Props = { params: Promise<{ id: string }> };

export default async function AdminGroupPage({ params }: Props) {
  await requireAdmin();
  const data = await getAdminGroup((await params).id);
  if (!data) notFound();
  const { group, history } = data;
  const candidates = group.members.filter(
    (m) => m.userId && !m.retiredAt && m.userId !== group.ownerUserId,
  );

  return (
    <>
      <p className="text-sm">
        <Link href="/admin/groups" className="text-[var(--color-teal)] hover:underline">
          <ArrowLeft />Groups
        </Link>
      </p>
      <AdminHeader eyebrow="Group" title={group.name}>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>
            Owner:{" "}
            <Link href={`/admin/users/${group.owner.id}`} className="text-[var(--color-teal)] hover:underline">
              {group.owner.name}
            </Link>{" "}
            ({group.owner.email})
          </span>
          {group.owner.bannedAt && <Badge tone="danger">Owner suspended</Badge>}
          <span>· created {format(group.createdAt, "d MMM yyyy")}</span>
          <span>
            · {group._count.sessions} game{group._count.sessions === 1 ? "" : "s"}
            {group.sessions[0] ? `, last on ${format(group.sessions[0].playedAt, "d MMM yyyy")}` : ""}
          </span>
        </div>
      </AdminHeader>

      <Panel title="Members" description="Last seen is the member's latest sign-in on any device.">
        <ul className="divide-y divide-[var(--color-border)]">
          {group.members.map((m) => {
            const isPrimary = m.userId === group.ownerUserId;
            return (
              <li key={m.id} className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span className="min-w-0">
                  <span className="font-semibold">{m.displayName}</span>
                  {m.user && m.userId ? (
                    <Link
                      href={`/admin/users/${m.userId}`}
                      className="ml-2 break-all text-[var(--color-teal)] hover:underline"
                    >
                      {m.user.email}
                    </Link>
                  ) : (
                    <span className="ml-2 text-[var(--color-muted)]">no login</span>
                  )}
                </span>
                <span className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-muted)]">
                  <Badge tone={isPrimary ? "info" : "neutral"}>
                    {isPrimary ? "Primary owner" : m.role === "owner" ? "Co-owner" : m.isGuest ? "Guest" : "Member"}
                  </Badge>
                  {m.retiredAt && <Badge>Left</Badge>}
                  {m.user?.bannedAt && <Badge tone="danger">Suspended</Badge>}
                  {m.user?.sessions[0] && (
                    <span>
                      seen <When date={m.user.sessions[0].updatedAt} />
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title="Transfer ownership"
          description="For when the owner has gone quiet. The new owner must be a current member with a login; the old owner stays a co-owner."
        >
          {candidates.length === 0 ? (
            <p className="text-sm text-[var(--color-muted)]">
              No other current member has a login, so there&apos;s nobody to hand it to.
            </p>
          ) : (
            <AdminForm
              action={transferGroupAdminAction.bind(null, group.id)}
              submitLabel="Transfer"
              confirm={{
                title: "Transfer ownership?",
                message: `The member you picked becomes primary owner of ${group.name}.`,
                label: "Transfer",
              }}
            >
              <div>
                <Label htmlFor="new-owner">New primary owner</Label>
                <select
                  id="new-owner"
                  name="memberId"
                  required
                  defaultValue=""
                  className="w-full h-11 rounded-xl border border-[var(--color-field-border)] bg-[var(--color-sand-deep)] px-3 text-[var(--color-ink)] outline-none focus:border-[var(--color-teal)]"
                >
                  <option value="" disabled>
                    Pick a member
                  </option>
                  {candidates.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.displayName} ({m.user?.email})
                    </option>
                  ))}
                </select>
              </div>
            </AdminForm>
          )}
        </Panel>

        <Panel title="Group name" description="Only the group's members see it.">
          <AdminForm action={renameGroupAdminAction.bind(null, group.id)} submitLabel="Save name">
            <div>
              <Label htmlFor="group-name">Name</Label>
              <Input id="group-name" name="name" defaultValue={group.name} maxLength={80} required />
            </div>
          </AdminForm>
        </Panel>
      </div>

      <Panel title="Admin history">
        <LogList entries={history} empty="No admin changes to this group." />
      </Panel>
    </>
  );
}
