import { cn } from "@/lib/utils";

const FOCUS =
  "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[var(--color-cyan)]";

const SELECTED = {
  teal: "bg-[var(--color-teal)] border-[var(--color-teal)] text-[var(--color-on-primary)] font-bold",
  accent:
    "bg-[var(--color-amber)] border-[var(--color-amber)] text-[var(--color-on-accent)] font-bold",
  cyan: "bg-[var(--color-cyan)]/20 border-[var(--color-cyan)] text-[var(--color-cyan)] font-bold",
  quiet: "bg-[var(--color-ink-soft)]/20 border-[var(--color-ink-soft)] font-bold",
};

/** A titled group of choices, read out with its title by screen readers. */
export function ChoiceGroup({
  id,
  legend,
  children,
  className,
}: {
  id?: string;
  legend: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <fieldset
      id={id}
      tabIndex={-1}
      className={cn("min-w-0 scroll-mt-20 space-y-3 outline-none", className)}
    >
      <legend className="mb-1.5 block text-sm font-medium text-[var(--color-ink)]">
        {legend}
      </legend>
      {children}
    </fieldset>
  );
}

/** A tappable choice: a real radio button or checkbox underneath. */
export function Choice({
  type,
  name,
  checked,
  onChange,
  tone = "teal",
  shape = "pill",
  selectedClassName,
  className,
  children,
  ...rest
}: {
  type: "radio" | "checkbox";
  name: string;
  checked: boolean;
  onChange: () => void;
  tone?: keyof typeof SELECTED;
  shape?: "pill" | "card" | "dot";
  /** Replaces the tone's selected look. */
  selectedClassName?: string;
  className?: string;
  children: React.ReactNode;
  "aria-label"?: string;
}) {
  return (
    <label
      className={cn(
        "relative inline-flex min-h-11 cursor-pointer select-none items-center border text-sm transition",
        FOCUS,
        shape === "pill" && "rounded-full px-4",
        shape === "card" && "gap-3 rounded-2xl px-3 py-2.5",
        shape === "dot" && "w-11 justify-center rounded-full font-bold",
        checked
          ? (selectedClassName ?? SELECTED[tone])
          : "border-[var(--color-border)] bg-[var(--color-panel)]",
        className,
      )}
    >
      <input
        type={type}
        name={name}
        checked={checked}
        onChange={onChange}
        aria-label={rest["aria-label"]}
        className="absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0"
      />
      {children}
    </label>
  );
}
