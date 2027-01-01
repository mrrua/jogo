import { auth } from "@/lib/auth";
import { CLIENT_IP_HEADER, clientIp } from "@/lib/client-ip";

/** Passes on the visitor's address, which the sign-in limits are counted by. */
function handler(request: Request) {
  const headers = new Headers(request.headers);
  headers.delete(CLIENT_IP_HEADER);
  const found = clientIp(request.headers);
  if (found) headers.set(CLIENT_IP_HEADER, found.ip);
  return auth.handler(new Request(request, { headers }));
}

export { handler as GET, handler as POST };
