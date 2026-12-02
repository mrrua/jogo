export const THEME_COOKIE = "jogo_theme";

export const THEMES = ["neon", "light", "dark"] as const;

export type Theme = (typeof THEMES)[number];

export const THEME_OPTIONS: {
  id: Theme;
  name: string;
  description: string;
}[] = [
  {
    id: "neon",
    name: "Neon Night",
    description: "Arcade energy — lime, magenta, and cyan glow.",
  },
  {
    id: "light",
    name: "Light",
    description: "Clean and bright for daytime game nights.",
  },
  {
    id: "dark",
    name: "Dark",
    description: "Soft dark mode without the neon flash.",
  },
];

export function isTheme(value: unknown): value is Theme {
  return typeof value === "string" && THEMES.includes(value as Theme);
}

export function parseTheme(value: string | undefined | null): Theme {
  return isTheme(value) ? value : "neon";
}
