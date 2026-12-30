import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { AdminActionButton, AdminForm } from "@/components/admin/admin-controls";
import { AdminHeader, Badge, LogList, Panel, When } from "@/components/admin/admin-ui";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isAdminEmail, requireAdmin } from "@/lib/admin";
import {
  banUserAction,
  deleteUserAdminAction,
  hideCardAction,
  renameMemberAction,
  renameUserAction,
  resetUsernameAction,
  signOutUserAction,
  unbanUserAction,
  unhideCardAction,
} from "@/lib/admin-actions";
import { getAdminUser } from "@/lib/admin-data";
import { ArrowLeft } from "@/components/ui/icons";
import { count } from "@/lib/utils";

export const metadata = { title: "Account" };

type Props = { params: Promise<{ id: string }> };

export default async function AdminUserPage({ params }: Props) {
  const admin = await requireAdmin();
  const data = await getAdminUser((await params).id);
  if (!data) notFound();
  const { user, deletion, history } = data;
  const isSelf = user.id === admin.id;
  const isAdmin = isAdminEmail(user.email);
  const locked = isSelf || isAdmin;

  return (
    <>
      <p className="text-sm">
        <Link href="/admin/users" className="text-[var(--color-teal)] hover:underline">
          <ArrowLeft />Accounts
        </Link>
      </p>
      <AdminHeader eyebrow="Account" title={user.name}>
        <p className="break-all">{user.email}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          {user.bannedAt && <Badge tone="danger">Suspended</Badge>}
          {isAdmin && <Badge tone="info">Admin</Badge>}
          {user.emailVerified ? <Badge tone="good">Email verified</Badge> : <Badge>Email not verified</Badge>}
          <span>Joined {format(user.createdAt, "d MMM yyyy")}</span>
          <span>· recorded {user._count.sessionsCreated} game{user._count.sessionsCreated === 1 ? "" : "s"}</span>
          <span>
            ·{" "}
            {user.sessions.length > 0 ? (
              <>
                last seen <When date={user.sessions[0]!.updatedAt} />
              </>
            ) : (
              "not signed in anywhere"
            )}
          </span>
        </div>
      </AdminHeader>

      {locked && (
        <p className="rounded-2xl border border-[var(--color-cyan)]/40 bg-[var(--color-panel)] px-4 py-3 text-sm text-[var(--color-ink-soft)]">
          {isSelf
            ? "This is your account. You can't suspend or delete it from here."
            : "This account is an admin. To suspend or delete it, remove it from ADMIN_EMAILS first."}
        </p>
      )}

      {user.bannedAt && (
        <Panel title="Suspended" danger>
          <p className="text-sm">
            Since {format(user.bannedAt, "d MMM yyyy, HH:mm 'UTC'")}.
            {user.bannedReason ? ` Note: ${user.bannedReason}` : " No note was left."}
          </p>
          <p className="text-sm text-[var(--color-muted)]">
            They can&apos;t sign in. Their groups, players and history are untouched.
          </p>
          <AdminActionButton
            action={unbanUserAction.bind(null, user.id)}
            label="Lift suspension"
            confirm={{
              title: "Lift the suspension?",
              message: `${user.email} will be able to sign in again.`,
              label: "Lift suspension",
            }}
          />
        </Panel>
      )}

      <Panel
        title="Players"
        description="Their player in each group. Cards are public at /u/username."
      >
        {user.memberships.length === 0 ? (
          <p className="text-sm text-[var(--color-muted)]">Not in any group.</p>
        ) : (
          <ul className="space-y-4">
            {user.memberships.map((m) => {
              const isPrimary = m.group.ownerUserId === user.id;
              const cardLive = m.publicProfile && !m.publicHiddenAt && !m.retiredAt && m.publicUsername;
              return (
                <li
                  key={m.id}
                  className="space-y-3 rounded-2xl border border-[var(--color-border)] p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{m.displayName}</span>
                    <span className="text-sm text-[var(--color-muted)]">in</span>
                    <Link
                      href={`/admin/groups/${m.group.id}`}
                      className="text-sm text-[var(--color-teal)] hover:underline"
                    >
                      {m.group.name}
                    </Link>
                    <Badge tone={isPrimary ? "info" : "neutral"}>
                      {isPrimary ? "Primary owner" : m.role === "owner" ? "Co-owner" : "Member"}
                    </Badge>
                    {m.retiredAt && <Badge>Left</Badge>}
                    <span className="text-xs text-[var(--color-muted)]">
                      {m._count.sessionPlayers} game{m._count.sessionPlayers === 1 ? "" : "s"}
                    </span>
                  </div>

                  <p className="text-sm">
                    Card:{" "}
                    {m.publicHiddenAt ? (
                      <Badge tone="danger">Taken down</Badge>
                    ) : cardLive ? (
                      <a
                        href={`/u/${m.publicUsername}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[var(--color-teal)] hover:underline"
                      >
                        /u/{m.publicUsername}
                      </a>
                    ) : m.publicUsername ? (
                      <span className="text-[var(--color-muted)]">
                        off (keeps @{m.publicUsername})
                      </span>
                    ) : (
                      <span className="text-[var(--color-muted)]">none</span>
                    )}
                  </p>

                  <div className="flex flex-wrap items-start gap-3">
                    {m.publicHiddenAt ? (
                      <AdminActionButton
                        action={unhideCardAction.bind(null, m.id)}
                        label="Allow card again"
                        confirm={{
                          title: "Allow this card again?",
                          message:
                            "They'll be able to share their card. It stays off until they turn it on themselves.",
                          label: "Allow",
                        }}
                      />
                    ) : (
                      <AdminActionButton
                        action={hideCardAction.bind(null, m.id)}
                        label="Take card down"
                        variant="danger"
                        confirm={{
                          title: "Take this card down?",
                          message:
                            "The card stops being public right away, and they can't turn it back on until you allow it.",
                          label: "Take down",
                          danger: true,
                        }}
                      />
                    )}
                    {m.publicUsername && (
                      <AdminActionButton
                        action={resetUsernameAction.bind(null, m.id)}
                        label={`Clear @${m.publicUsername}`}
                        confirm={{
                          title: `Clear @${m.publicUsername}?`,
                          message:
                            "The username is freed for anyone to take, and their card goes off until they pick a new one.",
                          label: "Clear username",
                          danger: true,
                        }}
                      />
                    )}
                  </div>

                  <AdminForm
                    action={renameMemberAction.bind(null, m.id)}
                    submitLabel="Rename player"
                    className="max-w-md"
                  >
                    <div>
                      <Label htmlFor={`name-${m.id}`}>Player name</Label>
                      <Input
                        id={`name-${m.id}`}
                        name="name"
                        defaultValue={m.displayName}
                        maxLength={80}
                        required
                      />
                    </div>
                  </AdminForm>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Account name">
          <AdminForm action={renameUserAction.bind(null, user.id)} submitLabel="Save name">
            <div>
              <Label htmlFor="account-name">Name</Label>
              <Input id="account-name" name="name" defaultValue={user.name} maxLength={60} required />
            </div>
          </AdminForm>
        </Panel>

        <Panel
          title="Sign-ins"
          description={`${user.sessions.length} active session${user.sessions.length === 1 ? "" : "s"}.`}
        >
          {user.sessions.length > 0 && (
            <ul className="space-y-1 text-sm text-[var(--color-ink-soft)]">
              {user.sessions.slice(0, 5).map((s) => (
                <li key={s.id} className="truncate">
                  <When date={s.updatedAt} /> · {s.userAgent ?? "Unknown device"}
                </li>
              ))}
            </ul>
          )}
          {!isSelf && user.sessions.length > 0 && (
            <AdminActionButton
              action={signOutUserAction.bind(null, user.id)}
              label="Sign out everywhere"
              confirm={{
                title: "Sign them out everywhere?",
                message: "They can sign straight back in unless you also suspend the account.",
                label: "Sign out",
              }}
            />
          )}
        </Panel>
      </div>

      {!locked && !user.bannedAt && (
        <Panel
          title="Suspend account"
          description="They're signed out everywhere and can't sign in. Nothing is deleted, and you can lift it any time."
          danger
        >
          <AdminForm
            action={banUserAction.bind(null, user.id)}
            submitLabel="Suspend"
            variant="danger"
            confirm={{
              title: "Suspend this account?",
              message: `${user.email} will be signed out everywhere and won't be able to sign in.`,
              label: "Suspend",
              danger: true,
            }}
            className="max-w-md"
          >
            <div>
              <Label htmlFor="ban-reason">Note for the log (optional, only admins see it)</Label>
              <Input id="ban-reason" name="reason" maxLength={200} placeholder="e.g. spam sign-ups" />
            </div>
          </AdminForm>
        </Panel>
      )}

      {!locked && (
        <Panel title="Delete account" danger>
          {deletion.blocking.length > 0 ? (
            <p className="text-sm">
              They&apos;re primary owner of{" "}
              {deletion.blocking.map((g, i) => (
                <span key={g.id}>
                  {i > 0 && ", "}
                  <Link href={`/admin/groups/${g.id}`} className="text-[var(--color-teal)] hover:underline">
                    {g.name}
                  </Link>
                </span>
              ))}
              , which other people use. Transfer ownership first, or suspend the account instead.
            </p>
          ) : (
            <>
              <div className="space-y-1 text-sm text-[var(--color-ink-soft)]">
                <p>Same rules as deleting your own account:</p>
                <ul className="list-disc pl-5">
                  {deletion.deletedGroups.length > 0 && (
                    <li>
                      Groups only they use are deleted with all their history:{" "}
                      {deletion.deletedGroups.map((g) => `${g.name} (${count(g.games, "game")})`).join(", ")}.
                    </li>
                  )}
                  <li>In other groups, their player stays as an ex-member, so results are kept.</li>
                  <li>The email can be used to sign up again. To stop that, suspend instead.</li>
                </ul>
              </div>
              <AdminForm
                action={deleteUserAdminAction.bind(null, user.id)}
                submitLabel="Delete account"
                pendingLabel="Deleting…"
                variant="danger"
                confirm={{
                  title: "Delete this account for good?",
                  message: "This can't be undone.",
                  label: "Delete",
                  danger: true,
                }}
                className="max-w-md"
              >
                <div>
                  <Label htmlFor="delete-confirm">Type {user.email} to confirm</Label>
                  <Input id="delete-confirm" name="confirm" autoComplete="off" required />
                </div>
              </AdminForm>
            </>
          )}
        </Panel>
      )}

      <Panel title="Admin history">
        <LogList entries={history} empty="No admin changes to this account." />
      </Panel>
    </>
  );
}
