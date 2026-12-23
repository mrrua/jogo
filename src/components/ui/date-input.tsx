import { Calendar } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

/**
 * A date field that looks like the other fields on phones too, where browsers
 * center the date and show nothing at all until one is picked. The hint and
 * icon are for touch screens only: see .date-input in globals.css.
 */
export function DateInput({
  value,
  emptyLabel,
  className,
  ...props
}: Omit<ComponentProps<"input">, "type" | "value"> & {
  value: string;
  /** What no date means here, such as "Any date". */
  emptyLabel: string;
}) {
  return (
    <span className="date-input relative block" data-empty={value === "" || undefined}>
      <Input
        {...props}
        type="date"
        value={value}
        className={cn("min-w-0", className)}
      />
      <span
        aria-hidden
        className="date-input-hint pointer-events-none absolute inset-y-0 left-[13px] items-center text-[var(--color-muted)]"
      >
        {emptyLabel}
      </span>
      <Calendar className="date-input-icon pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--color-muted)]" />
    </span>
  );
}
