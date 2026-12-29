import { cn } from "@/lib/utils";

/** Marks a winner. Size it with a 3:2 box, such as h-3 w-[1.125rem]. */
export function Crown({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 48 32"
      className={cn("shrink-0 text-[var(--color-crown)]", className)}
      fill="currentColor"
    >
      <path d="M4 8.5a3 3 0 1 1 3.9 2.86L14 18l7.6-11.1a3.4 3.4 0 1 1 4.8 0L34 18l6.1-6.64A3 3 0 1 1 43 11.4L39.6 27H8.4L5 11.4A3 3 0 0 1 4 8.5Z" />
      <rect x="8.4" y="28.5" width="31.2" height="3" rx="1.5" />
    </svg>
  );
}

/** Marks an achievement. Drawn to match the crown. */
export function Trophy({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 32 32"
      className={cn("shrink-0 text-[var(--color-crown)]", className)}
      fill="currentColor"
    >
      <path d="M8.5 3h15A1.5 1.5 0 0 1 25 4.5V12a9 9 0 0 1-18 0V4.5A1.5 1.5 0 0 1 8.5 3Z" />
      <path
        d="M7 7H3.5v2.5A5 5 0 0 0 8.5 14.5M25 7h3.5v2.5a5 5 0 0 1-5 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M14.25 19h3.5v5h-3.5z" />
      <rect x="8.5" y="25" width="15" height="4" rx="1.5" />
    </svg>
  );
}

/** Marks a date field. */
export function Calendar({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      className={cn("shrink-0", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="2.5" y="4" width="15" height="13.5" rx="3" />
      <path d="M2.5 8.5h15M6.5 2v3.5M13.5 2v3.5" />
    </svg>
  );
}

/** Marks a dropdown. */
export function ChevronDown({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      className={cn("shrink-0", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4.5 7.5 10 13l5.5-5.5" />
    </svg>
  );
}

/** Line icons sized to the text they sit beside. */
function Line({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      className={cn("inline-block shrink-0", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

const AFTER_TEXT = "ml-[0.35em] h-[0.95em] w-[0.95em] align-[-0.1em]";
const BEFORE_TEXT = "mr-[0.35em] h-[0.95em] w-[0.95em] align-[-0.1em]";

/** Goes somewhere. Put it straight after the text; it brings its own gap. */
export function ArrowRight({ className = AFTER_TEXT }: { className?: string }) {
  return (
    <Line className={className}>
      <path d="M3.5 10h13M11 4.5l5.5 5.5-5.5 5.5" />
    </Line>
  );
}

/** Goes back. Put it straight before the text; it brings its own gap. */
export function ArrowLeft({ className = BEFORE_TEXT }: { className?: string }) {
  return (
    <Line className={className}>
      <path d="M16.5 10h-13M9 4.5 3.5 10 9 15.5" />
    </Line>
  );
}

/** Opens another site. */
export function ArrowOut({ className = AFTER_TEXT }: { className?: string }) {
  return (
    <Line className={className}>
      <path d="M5.5 14.5l9-9M7 5.5h7.5V13" />
    </Line>
  );
}

export function Check({ className = BEFORE_TEXT }: { className?: string }) {
  return (
    <Line className={className}>
      <path d="M3.5 10.5l4.5 4.5 8.5-10" />
    </Line>
  );
}

export function Cross({ className = BEFORE_TEXT }: { className?: string }) {
  return (
    <Line className={className}>
      <path d="M4.5 4.5l11 11M15.5 4.5l-11 11" />
    </Line>
  );
}

export function Plus({ className = BEFORE_TEXT }: { className?: string }) {
  return (
    <Line className={className}>
      <path d="M10 3.5v13M3.5 10h13" />
    </Line>
  );
}

export function Minus({ className = BEFORE_TEXT }: { className?: string }) {
  return (
    <Line className={className}>
      <path d="M3.5 10h13" />
    </Line>
  );
}

/** Switches a number between plus and minus. */
export function PlusMinus({ className = BEFORE_TEXT }: { className?: string }) {
  return (
    <Line className={className}>
      <path d="M10 2.5v9M5.5 7h9M5.5 16.5h9" />
    </Line>
  );
}

/** Plays the same thing again. */
export function Replay({ className = BEFORE_TEXT }: { className?: string }) {
  return (
    <Line className={className}>
      <path d="M16.5 10a6.5 6.5 0 1 1-2-4.7M16.5 2.5v3.8h-3.8" />
    </Line>
  );
}

/** Starts recording a game. */
export function Play({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className={cn("shrink-0", className)}
      fill="currentColor"
    >
      <path d="M4 2.6v10.8a.8.8 0 0 0 1.2.7l8.6-5.4a.8.8 0 0 0 0-1.4L5.2 1.9A.8.8 0 0 0 4 2.6Z" />
    </svg>
  );
}

/** Marks a favorite. */
export function Heart({ className = BEFORE_TEXT }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      className={cn("inline-block shrink-0", className)}
      fill="currentColor"
    >
      <path d="M10 17.2 3.4 10.7a4.4 4.4 0 0 1 6.2-6.2l.4.4.4-.4a4.4 4.4 0 0 1 6.2 6.2L10 17.2Z" />
    </svg>
  );
}
