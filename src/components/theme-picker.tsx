"use client";

import { useEffect, useState } from "react";
import { setThemeAction } from "@/lib/theme-actions";
import { THEME_COOKIE, THEME_OPTIONS, type Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const preview: Record<Theme, { bg: string; accent: string; panel: string }> = {
  neon: { bg: "#07071a", accent: "#39ff14", panel: "#12122f" },
  light: { bg: "#f6f4ef", accent: "#0f766e", panel: "#ffffff" },
  dark: { bg: "#0c0f14", accent: "#2dd4bf", panel: "#151a22" },
};

function writeThemeCookie(theme: Theme) {
  const maxAge = 60 * 60 * 24 * 365;
  document.cookie = `${THEME_COOKIE}=${encodeURIComponent(theme)}; path=/; max-age=${maxAge}; samesite=lax`;
}

export function ThemePicker({ initialTheme }: { initialTheme: Theme }) {
  const [theme, setTheme] = useState<Theme>(initialTheme);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  function select(next: Theme) {
    if (next === theme) return;
    setTheme(next);
    writeThemeCookie(next);
    void setThemeAction(next).catch(() => {
      // Client cookie already applied; server sync is best-effort.
    });
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-[family-name:var(--font-display)] text-2xl">
          Theme
        </h2>
        <p className="text-sm text-[var(--color-muted)] mt-1">
          Pick how Jogo looks on this device.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {THEME_OPTIONS.map((option) => {
          const active = theme === option.id;
          const swatch = preview[option.id];
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              onClick={() => select(option.id)}
              className={cn(
                "text-left rounded-2xl border p-4 transition",
                active
                  ? "border-[var(--color-teal)] shadow-[var(--glow-lime)] bg-[var(--color-panel)]"
                  : "border-[var(--color-field-border)] bg-[var(--color-panel)] hover:border-[var(--color-teal)]",
              )}
            >
              <div
                className="mb-3 h-16 rounded-xl border overflow-hidden"
                style={{
                  background: swatch.bg,
                  borderColor: "rgba(128,128,128,0.25)",
                }}
              >
                <div className="flex h-full items-end gap-1 p-2">
                  <span
                    className="h-8 flex-1 rounded-md"
                    style={{ background: swatch.panel }}
                  />
                  <span
                    className="h-8 w-8 rounded-md"
                    style={{ background: swatch.accent }}
                  />
                </div>
              </div>
              <p className="font-semibold">{option.name}</p>
              <p className="text-xs text-[var(--color-muted)] mt-1 leading-relaxed">
                {option.description}
              </p>
              {active && (
                <p className="mt-2 text-xs font-bold uppercase tracking-wide text-[var(--color-teal)]">
                  Active
                </p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
