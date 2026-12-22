import { Wordmark } from "@/lib/logo";
import { cn } from "@/lib/utils";

/** The logo in the current theme's colors. Its size follows the font size. */
export function Logo({ className }: { className?: string }) {
  return (
    <Wordmark
      card="var(--color-teal)"
      j="var(--color-on-primary)"
      letters="var(--logo-letters)"
      className={cn("logo", className)}
    />
  );
}
