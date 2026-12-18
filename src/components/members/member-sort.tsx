"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { MEMBER_SORTS, type MemberSort } from "@/lib/member-list";

export function MemberSortSelect({ value }: { value: MemberSort }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  return (
    <label className="inline-flex items-center gap-2 text-sm">
      <span className="text-[var(--color-muted)]">Sort</span>
      <select
        value={value}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value;
          startTransition(() => {
            router.replace(
              next === "roster" ? pathname : `${pathname}?sort=${next}`,
              {
                scroll: false,
              },
            );
          });
        }}
        className="h-11 rounded-xl border border-[var(--color-field-border)] bg-[var(--color-panel)] px-2"
      >
        {Object.entries(MEMBER_SORTS).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
