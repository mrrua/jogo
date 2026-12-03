"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GroupSwitcher } from "@/components/nav/group-switcher";
import { cn } from "@/lib/utils";

const links = [
  { href: "/dashboard", label: "Home" },
  { href: "/play", label: "Play" },
  { href: "/history", label: "History" },
  { href: "/games", label: "Games" },
  { href: "/reports", label: "Reports" },
  { href: "/members", label: "Members" },
];

const desktopExtra = [{ href: "/settings", label: "Settings" }];

export function AppNav({
  groupName,
  groupId,
  groups,
}: {
  groupName: string;
  groupId: string;
  groups: { familyId: string; name: string }[];
}) {
  const pathname = usePathname();

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-sand)]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link
            href="/dashboard"
            className="font-[family-name:var(--font-display)] text-2xl tracking-tight neon-text animate-neon-pulse"
          >
            Jogo
          </Link>
          <nav className="hidden md:flex items-center gap-1">
            {[...links, ...desktopExtra].map((link) => {
              const active =
                pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "rounded-lg px-3 py-2 text-sm font-semibold transition",
                    active
                      ? "bg-[var(--color-teal)] text-[var(--color-on-primary)] shadow-[var(--glow-lime)]"
                      : "text-[var(--color-ink-soft)] hover:text-[var(--color-cyan)] hover:bg-black/[0.04]",
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/settings"
              className="md:hidden text-sm font-semibold text-[var(--color-cyan)]"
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

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--color-border)] bg-[var(--color-sand)]/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-6">
          {links.map((link) => {
            const active =
              pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-semibold",
                  active
                    ? "text-[var(--color-teal)]"
                    : "text-[var(--color-muted)]",
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full mb-0.5",
                    active
                      ? "bg-[var(--color-amber)] shadow-[var(--glow-pink)]"
                      : "bg-transparent",
                  )}
                />
                {link.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
