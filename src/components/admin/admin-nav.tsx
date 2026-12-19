"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/users", label: "Accounts" },
  { href: "/admin/games", label: "Games" },
  { href: "/admin/groups", label: "Groups" },
  { href: "/admin/messages", label: "Messages" },
  { href: "/admin/log", label: "Log" },
];

export function AdminNav({ openMessages }: { openMessages: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="-mx-4 overflow-x-auto px-4">
      <ul className="flex gap-1">
        {LINKS.map((l) => {
          const active =
            l.href === "/admin" ? pathname === "/admin" : pathname.startsWith(l.href);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "block whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold",
                  active
                    ? "bg-[var(--color-tint)] text-[var(--color-teal)]"
                    : "text-[var(--color-ink-soft)] hover:text-[var(--color-teal)]",
                )}
              >
                {l.label}
                {l.href === "/admin/messages" && openMessages > 0 && (
                  <span className="ml-1.5 rounded-full bg-[var(--color-teal)] px-1.5 py-0.5 text-xs font-bold text-[var(--color-on-primary)]">
                    <span className="sr-only">, </span>
                    {openMessages}
                    <span className="sr-only"> open</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
