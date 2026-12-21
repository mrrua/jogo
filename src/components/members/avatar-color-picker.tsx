"use client";

import { AVATAR_COLOR_NAMES, AVATAR_COLORS } from "@/lib/utils";

export function AvatarColorPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (color: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2.5">
      {AVATAR_COLORS.map((c, index) => {
        const selected = value.toLowerCase() === c.toLowerCase();
        return (
          <button
            key={c}
            type="button"
            aria-label={`${AVATAR_COLOR_NAMES[index]} avatar`}
            aria-pressed={selected}
            onClick={() => onChange(c)}
            className={`h-11 w-11 rounded-full transition-transform ${
              selected
                ? "scale-110 ring-2 ring-[var(--color-ink)] ring-offset-2 ring-offset-[var(--color-panel)] shadow-[var(--glow-lime)]"
                : "ring-1 ring-[var(--color-field-border)] hover:scale-105"
            }`}
            style={{ backgroundColor: c }}
          />
        );
      })}
    </div>
  );
}
