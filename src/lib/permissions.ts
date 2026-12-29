export const SESSION_EDIT_GRACE_MS = 15 * 60 * 1000;

export function canManageSession(input: {
  isOwner: boolean;
  userId: string;
  createdByUserId: string;
  createdAt: Date;
  now?: Date;
}) {
  if (input.isOwner) return true;
  if (input.createdByUserId !== input.userId) return false;
  const now = input.now ?? new Date();
  return now.getTime() - input.createdAt.getTime() <= SESSION_EDIT_GRACE_MS;
}

export function sessionGraceRemainingMs(createdAt: Date, now = new Date()) {
  return Math.max(0, SESSION_EDIT_GRACE_MS - (now.getTime() - createdAt.getTime()));
}

const JUST_RECORDED_MS = 2 * 60 * 1000;

/** New enough to show "Game recorded" and offer Undo. */
export function isJustRecorded(createdAt: Date, now = new Date()) {
  return now.getTime() - createdAt.getTime() <= JUST_RECORDED_MS;
}
