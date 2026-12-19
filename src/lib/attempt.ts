import { unstable_rethrow } from "next/navigation";

export const SAVE_FAILED = "Couldn’t save. Check your connection and try again.";
export const LOAD_FAILED = "Couldn’t reach Jogo. Check your connection and try again.";

/**
 * Run a server action from a form. A dropped connection comes back as an error
 * to show beside the form, instead of replacing the page. Redirects still
 * pass through, so call it inside a transition.
 */
export async function attempt<T>(
  run: () => Promise<T>,
  message: string = SAVE_FAILED,
): Promise<T | { error: string }> {
  try {
    return await run();
  } catch (error) {
    unstable_rethrow(error);
    return { error: message };
  }
}
