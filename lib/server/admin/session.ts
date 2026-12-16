import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import type { Client } from "pg";
import { address, inTransaction } from "../db";
import { clientIp } from "../intake";
import { adminSecretOk, newToken, sha256 } from "./crypto";
import { adminEmails, emailAllowed } from "./invites";
import type { Role } from "./rules";
import { origin } from "@/lib/site";

// ============================================================================
// WHO IS SIGNED IN TO THE ADMIN PANEL.
//
//  · THE COOKIE holds 32 random bytes; the database keeps only their SHA-256.
//    HttpOnly (no script reads it), SameSite=Lax (another site can link to a
//    panel page, which then opens signed in, but its forms cannot send the
//    cookie; server actions are posts, and Next.js also checks their Origin),
//    and in production Secure with the __Host- prefix (only this exact host,
//    over https, for the whole site). Not Strict: a link from an email then
//    arrived without the cookie and showed the sign-in form to someone who
//    was signed in.
//  · TWO KINDS OF SESSION: "half" after a right password (10 minutes, opens
//    only the code step), "full" after the code sent by email. Every page and
//    every action asks for a full one again — a layout check alone does not
//    guard a server action.
//  · A FULL SESSION ENDS after 12 hours unused, and after 7 days in any case.
//  · ONLY THE EMAILS IN ADMIN_EMAILS: an account whose email leaves the list
//    is signed out on its next click.
//  · OFF unless a database, ADMIN_SECRET and ADMIN_EMAILS are all configured.
// ============================================================================

export const COOKIE = process.env.NODE_ENV === "production" ? "__Host-ap_admin" : "ap_admin";
const HALF_MS = 10 * 60_000;
const FULL_MS = 7 * 24 * 60 * 60_000;
const IDLE_H = 12;
/** last_seen_at is written at most this often, not on every click */
const SEEN_EVERY_MS = 5 * 60_000;

export type AdminUser = {
  id: number;
  email: string;
  name: string;
  role: Role;
  sessionId: number;
  full: boolean;
};

export class DbError extends Error {}

/** One transaction for `work`. A database problem throws, and the panel's
 *  error page says so: an admin page must never pretend a list is empty. */
export async function db<T>(work: (c: Client) => Promise<T>): Promise<T> {
  const r = await inTransaction(work);
  if (!r.ok) throw new DbError(`database: ${r.code}`);
  return r.value;
}

/** the panel works only with a database, ADMIN_SECRET and ADMIN_EMAILS */
export async function adminOn(): Promise<boolean> {
  return adminSecretOk() && adminEmails().length > 0 && !!(await address());
}

/** the address emailed links are written for: the configured https site,
 *  else the host this request came to (a developer's computer) */
export async function linkBase(): Promise<string> {
  if (origin.startsWith("https://")) return origin;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host") ?? "localhost:4000"}`;
}

/** the visitor's address, as the public routes read it */
export async function requestIp(): Promise<string> {
  return clientIp(new Request("http://admin.local/", { headers: await headers() }));
}

/** "Chrome on Mac" — enough to tell one's own devices apart, nothing more */
export async function deviceName(): Promise<string> {
  const ua = (await headers()).get("user-agent") ?? "";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Browser";
  const os = /iPhone|iPad/.test(ua)
    ? "iPhone/iPad"
    : /Android/.test(ua)
      ? "Android"
      : /Mac OS X/.test(ua)
        ? "Mac"
        : /Windows/.test(ua)
          ? "Windows"
          : /Linux/.test(ua)
            ? "Linux"
            : "unknown";
  return `${browser} on ${os}`;
}

type Row = { sid: number; full: boolean; last_seen_at: Date; id: number; email: string; name: string; role: Role };

/** the signed-in admin (half or full session), or null */
export async function currentAdmin(): Promise<AdminUser | null> {
  if (!(await adminOn())) return null;
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const hash = await sha256(token);
  return db(async (c) => {
    const r = await c.query<Row>(
      `SELECT s.id AS sid, s."full", s.last_seen_at, a.id, a.email, a.name, a.role
         FROM admin_sessions s JOIN admins a ON a.id = s.admin_id
        WHERE s.token_hash = $1
          AND s.expires_at > now()
          AND a.disabled_at IS NULL
          AND (NOT s."full" OR s.last_seen_at > now() - make_interval(hours => $2))`,
      [hash, IDLE_H],
    );
    const row = r.rows[0];
    if (!row || !emailAllowed(row.email)) return null;
    if (row.full && Date.now() - new Date(row.last_seen_at).getTime() > SEEN_EVERY_MS) {
      await c.query("UPDATE admin_sessions SET last_seen_at = now() WHERE id = $1", [row.sid]);
    }
    return { id: row.id, email: row.email, name: row.name, role: row.role, sessionId: row.sid, full: row.full };
  });
}

/** The signed-in admin with a full session, or a redirect to the sign-in
 *  page. `owner` pages answer 404 to a helper: they do not exist for them. */
export async function requireAdmin(role?: "owner"): Promise<AdminUser> {
  const a = await currentAdmin();
  if (!a || !a.full) redirect("/admin/login");
  if (role === "owner" && a.role !== "owner") notFound();
  return a;
}

/** Saves a new session and returns its token (for the cookie). */
export async function newSession(c: Client, adminId: number, full: boolean): Promise<string> {
  const token = newToken();
  await c.query(
    `INSERT INTO admin_sessions (admin_id, token_hash, "full", expires_at, device)
     VALUES ($1, $2, $3, now() + make_interval(secs => $4), $5)`,
    [adminId, await sha256(token), full, (full ? FULL_MS : HALF_MS) / 1000, await deviceName()],
  );
  return token;
}

export async function setSessionCookie(token: string, full: boolean) {
  (await cookies()).set({
    name: COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: (full ? FULL_MS : HALF_MS) / 1000,
  });
}

export async function clearSessionCookie() {
  (await cookies()).set({
    name: COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
  });
}

export type EventKind =
  | "login"
  | "login_failed"
  | "locked"
  | "logout"
  | "setup"
  | "password"
  | "code_sent"
  | "invite"
  | "role"
  | "disable"
  | "enable"
  | "anonymise"
  | "export";

/** one line in the activity log; `detail` never holds a password, code, link
 *  or buyer detail */
export async function logEvent(c: Client, adminId: number | null, kind: EventKind, detail?: string) {
  await c.query("INSERT INTO admin_events (admin_id, kind, detail) VALUES ($1, $2, $3)", [
    adminId,
    kind,
    detail ? detail.slice(0, 200) : null,
  ]);
}
