import { NextResponse, type NextRequest } from "next/server";
import { JOIN_TOKEN_COOKIE } from "@/lib/join-constants";
import { PATH_HEADER } from "@/lib/safe-path";

/**
 * Tells pages which address was opened, so a signed-out visitor can be sent
 * back to it after signing in. Always overwritten, never taken from outside.
 */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(PATH_HEADER, request.nextUrl.pathname + request.nextUrl.search);
  const response = NextResponse.next({ request: { headers } });

  // Pages can't set cookies while they render, so an invite is noted here.
  const { pathname, searchParams } = request.nextUrl;
  const joinToken = pathname.startsWith("/join/")
    ? pathname.slice("/join/".length)
    : pathname === "/signup" || pathname === "/login"
      ? searchParams.get("join")?.trim()
      : null;
  // A prefetch isn't someone opening the invite.
  if (joinToken && /^[\w-]{16,64}$/.test(joinToken) && !request.headers.has("next-router-prefetch")) {
    response.cookies.set(JOIN_TOKEN_COOKIE, joinToken, {
      path: "/",
      sameSite: "lax",
      httpOnly: true,
      maxAge: 60 * 60 * 24 * 7,
    });
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|pwa-icons|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|txt|xml)$).*)",
  ],
};
