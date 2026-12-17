// PROTOTYPE (auth spike): the mobile OAuth bounce from ADR 0003.
//
// Convex redirects here with ?convexAuthCode=… (or ?convexAuthError=…). This is
// a route handler, not a page, so the web ConvexAuthProvider never sees (and
// never strips) the code. It forwards the params to the fixed app scheme; the
// iOS auth session is waiting for exactly `skillcast://auth`. The code is
// useless without the `state` that never left the device.
import type { NextRequest } from "next/server";

const APP_CALLBACK = "skillcast://auth";
const FORWARDED = ["convexAuthCode", "convexAuthError"] as const;

export function GET(request: NextRequest) {
  const forwarded = new URLSearchParams();
  for (const key of FORWARDED) {
    const value = request.nextUrl.searchParams.get(key);
    if (value !== null) forwarded.set(key, value);
  }
  return new Response(null, {
    status: 302,
    headers: { Location: `${APP_CALLBACK}?${forwarded}`, "Cache-Control": "no-store" },
  });
}
