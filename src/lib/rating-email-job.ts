import { sendDueRatingEmails } from "@/lib/game-ratings";

const EVERY_MS = 60_000;

/**
 * Send rating emails once their wait is over. What's waiting is kept in the
 * database, so a restart or deploy only delays it.
 */
export function startRatingEmails() {
  let running = false;
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await sendDueRatingEmails();
    } catch (error) {
      console.error("[rating-email]", error);
    } finally {
      running = false;
    }
  }, EVERY_MS).unref();
}
