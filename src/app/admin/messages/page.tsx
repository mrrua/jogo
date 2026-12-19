import Link from "next/link";
import { format } from "date-fns";
import { AdminActionButton } from "@/components/admin/admin-controls";
import {
  AdminHeader,
  Badge,
  FilterLinks,
  Pager,
  When,
  withParams,
} from "@/components/admin/admin-ui";
import { requireAdmin } from "@/lib/admin";
import {
  deleteMessageAction,
  markMessageDoneAction,
  reopenMessageAction,
} from "@/lib/admin-actions";
import { getAdminMessages } from "@/lib/admin-data";
import { topicLabel } from "@/lib/contact";

export const metadata = { title: "Messages" };

type Props = { searchParams: Promise<{ filter?: string; page?: string }> };

export default async function AdminMessagesPage({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const r = await getAdminMessages(sp);
  const href = (params: Record<string, string | number | undefined>) =>
    withParams("/admin/messages", { filter: r.filter === "open" ? undefined : r.filter, ...params });

  return (
    <>
      <AdminHeader eyebrow="Admin" title="Messages">
        From the Contact page. Reply by email, then mark it done.
      </AdminHeader>

      <FilterLinks
        current={r.filter}
        options={[
          { value: "open", label: "Open" },
          { value: "done", label: "Done" },
          { value: "all", label: "All" },
        ]}
        href={(v) => withParams("/admin/messages", { filter: v === "open" ? undefined : v })}
      />

      <Pager page={r.page} pages={r.pages} total={r.total} noun="message" href={(p) => href({ page: p })} />

      {r.messages.length === 0 ? (
        <p className="text-[var(--color-muted)]">
          {r.filter === "open" ? "No open messages. All caught up." : "No messages here."}
        </p>
      ) : (
        <ul className="space-y-4">
          {r.messages.map((m) => (
            <li
              key={m.id}
              className="space-y-3 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5"
            >
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge tone={m.topic === "report" ? "danger" : "info"}>{topicLabel(m.topic)}</Badge>
                {m.doneAt ? <Badge tone="good">Done</Badge> : <Badge>Open</Badge>}
                <span className="text-[var(--color-muted)]">
                  <When date={m.createdAt} />
                </span>
              </div>

              <p className="text-sm">
                <span className="font-semibold">{m.name}</span>{" "}
                <a
                  href={`mailto:${m.email}?subject=${encodeURIComponent("Re: your message to Jogo")}`}
                  className="break-all text-[var(--color-teal)] hover:underline"
                >
                  {m.email}
                </a>
                {m.user ? (
                  <>
                    {" · "}
                    <Link href={`/admin/users/${m.user.id}`} className="text-[var(--color-teal)] hover:underline">
                      Signed in: view account
                    </Link>
                    {m.user.bannedAt && (
                      <>
                        {" "}
                        <Badge tone="danger">Suspended</Badge>
                      </>
                    )}
                  </>
                ) : (
                  <span className="text-[var(--color-muted)]"> · not signed in, so the email is unconfirmed</span>
                )}
              </p>

              <p className="whitespace-pre-wrap break-words rounded-2xl bg-[var(--color-sand-deep)] p-4 text-[var(--color-ink)]">
                {m.body}
              </p>

              {m.doneAt && (
                <p className="text-xs text-[var(--color-muted)]">
                  Done {format(m.doneAt, "d MMM yyyy, HH:mm 'UTC'")}
                </p>
              )}

              <div className="flex flex-wrap items-start gap-3">
                {m.doneAt ? (
                  <AdminActionButton action={reopenMessageAction.bind(null, m.id)} label="Reopen" />
                ) : (
                  <AdminActionButton
                    action={markMessageDoneAction.bind(null, m.id)}
                    label="Mark done"
                    variant="primary"
                  />
                )}
                <AdminActionButton
                  action={deleteMessageAction.bind(null, m.id)}
                  label="Delete"
                  variant="ghost"
                  confirm={{
                    title: "Delete this message?",
                    message: "For spam. For real messages, Mark done keeps a record instead.",
                    label: "Delete",
                    danger: true,
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
