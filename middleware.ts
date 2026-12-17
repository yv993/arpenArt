import { NextResponse, type NextRequest } from "next/server";
import { categories, isCollection } from "@/lib/content";
import { INTL_SLUGS } from "@/lib/langs";

// AN UNKNOWN /shop/<slug> IS A REAL 404. The line pages are made on each
// visit (the admin panel's edits, lib/server/catalogue.ts), and the loading
// screen sends the page's start, with status 200, before the page can say
// "not found". The lines themselves are fixed in code (the panel cannot add
// one), so the list is known here, before anything renders.
const LINES = new Set(categories.filter((c) => !isCollection(c)).map((c) => c.slug));

// THE ADMIN PANEL'S FRONT DOOR. A visitor with no admin cookie at all is sent
// to the sign-in page with a real redirect, before any page renders. This
// only looks at whether the cookie is there; whether it is valid is checked
// by every page and action (lib/server/admin/session.ts), which is the real
// guard. Without this, the shop's loading screen streams the page first and
// the redirect happens only once the browser runs its script.
// The matcher keeps all three off every other path of the shop.

const COOKIE = process.env.NODE_ENV === "production" ? "__Host-ap_admin" : "ap_admin";
const OPEN = ["/admin/login", "/admin/setup"];

// THE ARMENIAN AND RUSSIAN PAGES (/hy, /ru — lib/intl.ts) tell the root
// layout their language through a request header, so <html lang> is right in
// the first byte a search engine reads. An unknown /hy/shop/<slug> is a real
// 404 for the same reason as above.
const INTL = /^\/(hy|ru)(?:\/|$)/;
const INTL_LINE = /^\/(?:hy|ru)\/shop\/([^/]+)\/?$/;

export function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const lang = INTL.exec(path)?.[1];
  if (lang) {
    const slug = INTL_LINE.exec(path)?.[1];
    if (slug !== undefined && !INTL_SLUGS.has(slug)) return NextResponse.rewrite(new URL("/__no-such-page", req.url));
    const headers = new Headers(req.headers);
    headers.set("x-ap-lang", lang);
    return NextResponse.next({ request: { headers } });
  }
  if (path.startsWith("/shop/")) {
    const slug = path.slice("/shop/".length).replace(/\/+$/, "");
    // an address no route serves: Next answers it with the 404 page and a 404
    if (!LINES.has(slug)) return NextResponse.rewrite(new URL("/__no-such-page", req.url));
    return NextResponse.next();
  }
  if (OPEN.some((p) => path === p || path.startsWith(p + "/"))) return NextResponse.next();
  if (req.cookies.has(COOKIE)) return NextResponse.next();
  if (path.startsWith("/admin/orders/csv")) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(new URL("/admin/login", req.url));
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/shop/:slug", "/hy", "/hy/:path*", "/ru", "/ru/:path*"],
};
