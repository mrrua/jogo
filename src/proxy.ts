import { NextResponse, type NextRequest } from "next/server";
import { PATH_HEADER } from "@/lib/safe-path";

/**
 * Tells pages which address was opened, so a signed-out visitor can be sent
 * back to it after signing in. Always overwritten, never taken from outside.
 */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(PATH_HEADER, request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|pwa-icons|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|txt|xml)$).*)",
  ],
};
