import { NextResponse, type NextRequest } from "next/server";

// THE ADMIN PANEL'S FRONT DOOR. A visitor with no admin cookie at all is sent
// to the sign-in page with a real redirect, before any page renders. This
// only looks at whether the cookie is there; whether it is valid is checked
// by every page and action (lib/server/admin/session.ts), which is the real
// guard. Without this, the shop's loading screen streams the page first and
// the redirect happens only once the browser runs its script.
// The matcher keeps it off every other path of the shop.

const COOKIE = process.env.NODE_ENV === "production" ? "__Host-ap_admin" : "ap_admin";
const OPEN = ["/admin/login", "/admin/setup"];

export function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (OPEN.some((p) => path === p || path.startsWith(p + "/"))) return NextResponse.next();
  if (req.cookies.has(COOKIE)) return NextResponse.next();
  if (path.startsWith("/admin/orders/csv")) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(new URL("/admin/login", req.url));
}

export const config = { matcher: ["/admin", "/admin/:path*"] };
