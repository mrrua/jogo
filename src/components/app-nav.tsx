"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GroupSwitcher } from "@/components/nav/group-switcher";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";

// One 24px line-icon set: 1.75 stroke, round joins.
const links = [
  { href: "/dashboard", label: "Home", icon: "M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" },
  { href: "/play", label: "Play", icon: "M12 5v14M5 12h14" },
  { href: "/history", label: "History", icon: "M12 4a8 8 0 1 1-7.4 5M4 4v5h5M12 8v4l3 2" },
  { href: "/games", label: "Games", icon: "M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" },
  { href: "/reports", label: "Reports", icon: "M5 20v-8M12 20V4M19 20v-5" },
  { href: "/members", label: "Members", icon: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 4.3a3.5 3.5 0 0 1 0 6.4M17.5 14.8c2.1.7 3.5 2.6 3.5 5.2" },
];

const desktopExtra = [{ href: "/settings", label: "Settings" }];

export function AppNav({
  groupName,
  groupId,
  groups,
  isAdmin = false,
  openMessages = 0,
}: {
  groupName: string;
  groupId: string;
  groups: { groupId: string; name: string }[];
  isAdmin?: boolean;
  openMessages?: number;
}) {
  const pathname = usePathname();

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-sand)]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center text-3xl"
          >
            <Logo className="animate-neon-pulse" />
          </Link>
          <nav aria-label="Main" className="hidden md:flex items-center gap-1">
            {[...links, ...desktopExtra].map((link) => {
              const active =
                pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold transition",
                    active
                      ? "bg-[var(--color-teal)] text-[var(--color-on-primary)] shadow-[var(--glow-lime)]"
                      : link.href === "/play"
                        ? "border border-[var(--color-teal)] text-[var(--color-teal)] hover:bg-[var(--color-teal)]/10"
                        : "text-[var(--color-ink-soft)] hover:text-[var(--color-cyan)] hover:bg-[var(--color-tint)]",
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-3 min-w-0">
            {isAdmin && (
              <Link
                href={openMessages > 0 ? "/admin/messages" : "/admin"}
                title={
                  openMessages > 0
                    ? `You're a Jogo admin. ${openMessages} open message${openMessages === 1 ? "" : "s"}.`
                    : "You're a Jogo admin. Open the admin area."
                }
                className="inline-flex min-h-11 shrink-0 items-center"
              >
                <span className="rounded-full border border-[var(--color-cyan)]/60 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-[var(--color-cyan)] hover:bg-[var(--color-tint)]">
                  Admin
                  {openMessages > 0 && (
                    <>
                      <span className="sr-only">, {openMessages} open messages</span>
                      <span aria-hidden className="ml-1 rounded-full bg-[var(--color-teal)] px-1.5 text-[var(--color-on-primary)]">
                        {openMessages}
                      </span>
                    </>
                  )}
                </span>
              </Link>
            )}
            <Link
              href="/settings"
              aria-current={pathname.startsWith("/settings") ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-[var(--color-cyan)] md:hidden",
                pathname.startsWith("/settings") && "bg-[var(--color-cyan)]/15 underline underline-offset-4 light:text-[var(--color-ink)]",
              )}
            >
              Settings
            </Link>
            <GroupSwitcher
              activeGroupId={groupId}
              activeGroupName={groupName}
              groups={groups}
            />
          </div>
        </div>
      </header>

      <nav aria-label="Main" data-bottom-nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--color-border)] bg-[var(--color-sand)]/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]">
        <div className="grid h-15 grid-cols-6">
          {links.map((link) => {
            const active =
              pathname === link.href || pathname.startsWith(`${link.href}/`);
            const play = link.href === "/play";
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 text-xs font-semibold tracking-tight",
                  active || play
                    ? "text-[var(--color-teal)]"
                    : "text-[var(--color-ink-soft)]",
                )}
              >
                <span
                  className={cn(
                    "flex h-7 items-center justify-center rounded-full",
                    // Only the current page is filled; Play is an outline until then.
                    active
                      ? "w-12 bg-[var(--color-teal)] text-[var(--color-on-primary)]"
                      : play
                        ? "w-12 border border-[var(--color-teal)]"
                        : "w-12",
                  )}
                >
                  <svg
                    aria-hidden
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={play ? 2.5 : 1.75}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d={link.icon} />
                  </svg>
                </span>
                {link.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
