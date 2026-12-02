"use server";

import { cookies } from "next/headers";
import { THEME_COOKIE, isTheme, type Theme } from "@/lib/theme";

export async function setThemeAction(theme: Theme) {
  if (!isTheme(theme)) {
    throw new Error("Invalid theme.");
  }

  const cookieStore = await cookies();
  cookieStore.set(THEME_COOKIE, theme, {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });
}
