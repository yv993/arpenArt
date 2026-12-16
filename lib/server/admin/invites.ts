import type { Client } from "pg";
import { newToken, sha256 } from "./crypto";
import type { Role } from "./rules";

// ============================================================================
// SETUP LINKS. A new admin, or one who lost their password, gets a one-time
// link to /admin/setup. There they choose their own password, so no password
// ever travels by email or chat. An owner's invite works for 48 hours; a link
// a person asks for themselves (/admin/setup, by email) for 1 hour. A newer
// link for the same email cancels the older ones. Only the token's SHA-256 is
// stored.
//
// Imports nothing from Next.js: scripts/admin-invite.ts uses it from a
// terminal too.
// ============================================================================

const INVITE_HOURS = 48;

export const cleanEmail = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase().slice(0, 200) : "");
export const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
export const cleanName = (v: unknown) =>
  (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f@]/g, "").trim().slice(0, 40) : "");

/** THE ONLY EMAILS THAT MAY EVER SIGN IN: ADMIN_EMAILS, a comma list. An
 *  account or invite for any other email does nothing. Empty or unset, the
 *  panel is off: nobody at all. */
export const adminEmails = (): string[] =>
  (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => cleanEmail(e))
    .filter(emailOk);

/** "y…@gmail.com": enough to tell which inbox, no more */
export const maskEmail = (email: string) => {
  const [name, host] = email.split("@");
  return `${name.slice(0, 1)}…@${host}`;
};

export const emailAllowed = (email: string) => !!email && adminEmails().includes(cleanEmail(email));

/** Saves a new invite and returns the path to send, "/admin/setup?token=…". */
export async function createInvite(
  c: Client,
  o: { email: string; name: string; role: Role; createdById: number | null; hours?: number },
): Promise<string> {
  const token = newToken();
  // one live link per email: an older one still lying in an inbox stops working
  await c.query("UPDATE admin_invites SET used_at = now() WHERE email = $1 AND used_at IS NULL", [o.email]);
  await c.query(
    `INSERT INTO admin_invites (token_hash, email, name, role, created_by_id, expires_at)
     VALUES ($1, $2, $3, $4, $5, now() + make_interval(hours => $6))`,
    [await sha256(token), o.email, o.name, o.role, o.createdById, o.hours ?? INVITE_HOURS],
  );
  return `/admin/setup?token=${encodeURIComponent(token)}`;
}

export type LiveInvite = { id: number; email: string; name: string; role: Role; existing: boolean };

/** The invite this token opens, if it is unused and in date. `existing` =
 *  the email already has an account (a reset, not a new admin). */
export async function findInvite(c: Client, token: string): Promise<LiveInvite | null> {
  if (!token || token.length > 100) return null;
  const r = await c.query<{ id: number; email: string; name: string; role: Role; existing: boolean }>(
    `SELECT i.id, i.email, i.name, i.role, EXISTS (SELECT 1 FROM admins a WHERE a.email = i.email) AS existing
       FROM admin_invites i
      WHERE i.token_hash = $1 AND i.used_at IS NULL AND i.expires_at > now()`,
    [await sha256(token)],
  );
  return r.rows[0] ?? null;
}
