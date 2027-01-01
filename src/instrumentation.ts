/** Runs once when the server starts. */
export async function register() {
  // Production only: a local copy may be pointed at the live database.
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  const { startRatingEmails } = await import("@/lib/rating-email-job");
  startRatingEmails();
}
