import { RELEASES } from "@/lib/releases";

/** The version people are running: the newest release, including its patches. */
export const CURRENT_VERSION = RELEASES[0]!.latestPatch ?? RELEASES[0]!.version;
