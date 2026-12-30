/** Turns a sign-in library error into a sentence a member can act on. */
export function friendlyAuthError(
  mode: "login" | "signup" | "forgot" | "reset",
  error: { code?: string; status?: number; message?: string } | null | undefined,
) {
  if (error?.status === 429 || error?.code === "TOO_MANY_REQUESTS") {
    return mode === "forgot"
      ? "You can ask for up to 3 links an hour. Wait an hour, then try again."
      : "Too many attempts. Wait a few minutes, then try again.";
  }
  switch (error?.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "That email or password isn’t right. Check both and try again.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "An account with this email already exists. Sign in instead.";
    case "PASSWORD_TOO_SHORT":
      return "Passwords need at least 8 characters.";
    case "PASSWORD_TOO_LONG":
      return "That password is too long. Try a shorter one.";
    case "INVALID_EMAIL":
      return "Enter an email address like name@example.com.";
  }
  return {
    login: "Couldn’t sign you in. Try again.",
    signup: "Couldn’t create your account. Check the details and try again.",
    forgot: "Couldn’t send a reset link. Try again in a few minutes.",
    reset: "Couldn’t update your password. Try again.",
  }[mode];
}
