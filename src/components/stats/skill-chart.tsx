import { Sparkline } from "@/components/stats/sparkline";

/** Skill over time, with the start, current and peak values written out. */
export function SkillChart({
  name,
  values,
  peak,
  provisional,
}: {
  name: string;
  /** Skill after each competitive game, oldest first. */
  values: number[];
  peak: number;
  provisional: boolean;
}) {
  if (values.length < 2) return null;
  const first = Math.round(values[0]!);
  const now = Math.round(values[values.length - 1]!);
  const top = Math.round(peak);
  const strong = "font-bold text-[var(--color-ink)]";
  return (
    <div className="tabular-nums">
      <div className="mb-1 flex items-baseline justify-between gap-3 text-sm text-[var(--color-muted)]">
        <span>
          Skill over {values.length} competitive games
          {provisional ? " · still settling" : ""}
        </span>
        <span className="shrink-0">
          Peak <span className={strong}>{top}</span>
        </span>
      </div>
      <Sparkline
        values={values}
        label={`${name}’s Skill: ${first} after the first game, ${now} now, peak ${top}`}
      />
      <div className="mt-1 flex justify-between gap-3 text-sm text-[var(--color-muted)]">
        <span>
          First game <span className={strong}>{first}</span>
        </span>
        <span>
          Now <span className={strong}>{now}</span>
        </span>
      </div>
    </div>
  );
}
