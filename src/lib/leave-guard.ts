/** Asks before leaving a page with unsaved changes. At most one page sets it. */
let guard: (() => Promise<boolean>) | null = null;

export function setLeaveGuard(next: (() => Promise<boolean>) | null) {
  guard = next;
}

/** True when it's fine to leave the page. */
export async function canLeavePage() {
  return guard ? guard() : true;
}
