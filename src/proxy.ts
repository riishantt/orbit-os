import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/pin";

// Proxy defaults to the Node.js runtime, which is required here for Node's
// `crypto` module (HMAC verification of the session cookie).
export function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  if (verifySessionToken(token)) {
    return NextResponse.next();
  }

  const unlockUrl = new URL("/unlock", request.url);
  return NextResponse.redirect(unlockUrl);
}

export const config = {
  matcher: [
    "/((?!unlock|api/auth|_next/static|_next/image|favicon.ico|manifest.json|sw.js|icons).*)",
  ],
};
