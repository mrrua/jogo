"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { VERIFY_DISMISSED_COOKIE } from "@/lib/banner";
import { requireUser } from "@/lib/session";

/** Hide the "confirm your email" banner until they next sign in. */
export async function dismissVerifyBannerAction() {
  const { session } = await requireUser();
  // Holds this sign-in's id, so a new sign-in no longer matches.
  (await cookies()).set(VERIFY_DISMISSED_COOKIE, session.id, {
    path: "/",
    sameSite: "lax",
    httpOnly: true,
  });
  revalidatePath("/", "layout");
}
