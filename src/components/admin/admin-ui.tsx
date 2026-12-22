import Link from "next/link";
import { format, formatDistanceToNowStrict } from "date-fns";
import { ADMIN_ACTION_LABELS } from "@/lib/admin";
import { cn } from "@/lib/utils";
import { ArrowLeft, ArrowRight } from "@/components/ui/icons";

export function AdminHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="space-y-2">
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-[var(--color-cyan)]">
        {eyebrow}
      </p>
      <h1 className="break-words font-[family-name:var(--font-display)] text-4xl tracking-tight">
        {title}
      </h1>
      {children && <div className="text-[var(--color-muted)]">{children}</div>}
    </header>
  );
}

export function Panel({
  title,
  description,
  danger,
  children,
  className,
}: {
  title?: string;
  description?: React.ReactNode;
  danger?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-3xl border bg-[var(--color-panel)] p-5 space-y-4",
        danger ? "border-[var(--color-danger)]/40" : "border-[var(--color-border)]",
        className,
      )}
    >
      {(title || description) && (
        <div>
          {title && (
            <h2 className="font-[family-name:var(--font-display)] text-2xl">{title}</h2>
          )}
          {description && (
            <p className="mt-1 text-sm text-[var(--color-muted)]">{description}</p>
          )}
        </div>
      )}
      {children}
    </section>
  );
}

/** A GET search box that keeps the page's other filters. */
export function SearchBox({
  action,
  q,
  placeholder,
  hidden = {},
}: {
  action: string;
  q: string;
  placeholder: string;
  hidden?: Record<string, string | undefined>;
}) {
  return (
    <form action={action} method="get" role="search" className="flex gap-2">
      {Object.entries(hidden).map(([k, v]) =>
        v ? <input key={k} type="hidden" name={k} value={v} /> : null,
      )}
      <input
        type="search"
        name="q"
        defaultValue={q}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-w-0 flex-1 h-11 rounded-xl border border-[var(--color-field-border)] bg-[var(--color-sand-deep)] px-3 text-base text-[var(--color-ink)] placeholder:text-[var(--color-muted)] outline-none focus:border-[var(--color-teal)]"
      />
      <button
        type="submit"
        className="h-11 rounded-xl bg-[var(--color-teal)] px-4 text-sm font-bold text-[var(--color-on-primary)]"
      >
        Search
      </button>
    </form>
  );
}

/** Filter chips as links, so the current choice survives a reload. */
export function FilterLinks({
  options,
  current,
  href,
}: {
  options: { value: string; label: string }[];
  current: string;
  href: (value: string) => string;
}) {
  return (
    <nav aria-label="Filter" className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = o.value === current;
        return (
          <Link
            key={o.value}
            href={href(o.value)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-full border px-3 py-1 text-sm",
              active
                ? "border-[var(--color-teal)] bg-[var(--color-tint)] font-semibold text-[var(--color-teal)]"
                : "border-[var(--color-border)] text-[var(--color-ink-soft)] hover:border-[var(--color-teal)]/50",
            )}
          >
            {o.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Pager({
  page,
  pages,
  total,
  noun,
  href,
}: {
  page: number;
  pages: number;
  total: number;
  noun: string;
  href: (page: number) => string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm text-[var(--color-muted)]">
      <span>
        {total.toLocaleString()} {noun}
        {total === 1 ? "" : "s"}
        {pages > 1 ? ` · page ${page} of ${pages}` : ""}
      </span>
      {pages > 1 && (
        <span className="flex gap-3">
          {page > 1 && (
            <Link href={href(page - 1)} className="font-semibold text-[var(--color-teal)]">
              <ArrowLeft />Newer
            </Link>
          )}
          {page < pages && (
            <Link href={href(page + 1)} className="font-semibold text-[var(--color-teal)]">
              Older<ArrowRight />
            </Link>
          )}
        </span>
      )}
    </div>
  );
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "danger" | "good" | "info";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
        tone === "danger" && "border-[var(--color-danger)]/50 text-[var(--color-danger)]",
        tone === "good" && "border-[var(--color-teal)]/50 text-[var(--color-teal)]",
        tone === "info" && "border-[var(--color-cyan)]/50 text-[var(--color-cyan)]",
        tone === "neutral" && "border-[var(--color-border)] text-[var(--color-muted)]",
      )}
    >
      {children}
    </span>
  );
}

export function When({ date }: { date: Date }) {
  return (
    <time dateTime={date.toISOString()} title={format(date, "d MMM yyyy, HH:mm 'UTC'")}>
      {formatDistanceToNowStrict(date, { addSuffix: true })}
    </time>
  );
}

const TARGET_PATH: Record<string, string> = {
  user: "/admin/users/",
  game: "/admin/games/",
  group: "/admin/groups/",
};

type LogEntry = {
  id: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  targetLabel: string;
  detail: string | null;
  createdAt: Date;
};

/** Audit log rows. Targets still link to their page; deleted ones 404 there. */
export function LogList({ entries, empty }: { entries: LogEntry[]; empty: string }) {
  if (entries.length === 0) {
    return <p className="text-sm text-[var(--color-muted)]">{empty}</p>;
  }
  return (
    <ul className="divide-y divide-[var(--color-border)]">
      {entries.map((e) => {
        const path = TARGET_PATH[e.targetType];
        return (
          <li key={e.id} className="py-3 text-sm">
            <p>
              <span className="font-semibold">{ADMIN_ACTION_LABELS[e.action] ?? e.action}</span>
              {" · "}
              {e.targetType === "message" && e.action !== "message.delete" ? (
                <Link href="/admin/messages?filter=all" className="text-[var(--color-teal)] hover:underline">
                  {e.targetLabel}
                </Link>
              ) : path && e.action !== "user.delete" && e.action !== "game.delete" ? (
                <Link href={`${path}${e.targetId}`} className="text-[var(--color-teal)] hover:underline">
                  {e.targetLabel}
                </Link>
              ) : (
                <span>{e.targetLabel}</span>
              )}
            </p>
            {e.detail && <p className="mt-0.5 break-words text-[var(--color-ink-soft)]">{e.detail}</p>}
            <p className="mt-0.5 text-xs text-[var(--color-muted)]">
              {e.adminEmail} · <When date={e.createdAt} />
            </p>
          </li>
        );
      })}
    </ul>
  );
}

/** Build a URL from a base path and params, leaving out empty ones. */
export function withParams(base: string, params: Record<string, string | number | undefined>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "" && !(k === "page" && v === 1)) sp.set(k, String(v));
  }
  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
}
