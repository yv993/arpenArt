"use server";

import { headers } from "next/headers";
import type { Client } from "pg";
import { clean } from "@/lib/server/intake";
import { resendOn, sendMail, senderVerified } from "@/lib/server/mail";
import { cleanEmail, cleanName, createInvite, emailOk } from "@/lib/server/admin/invites";
import { db, logEvent, requireAdmin } from "@/lib/server/admin/session";
import { origin } from "@/lib/site";
import type { FormState } from "../../ui";

// ============================================================================
// THE TEAM (owner only). The rule that matters: there is always at least one
// owner who can sign in, so the panel can never be left with nobody able to
// manage it.
// ============================================================================

/** the address links are written for: the configured https site, else the
 *  host this request came to (a developer's computer) */
async function base(): Promise<string> {
  if (origin.startsWith("https://")) return origin;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host") ?? "localhost:4000"}`;
}

/** the account or invite a form names; null when it names none (a form
 *  changed by hand must get "Not found", not a database error) */
function idOf(form: FormData): number | null {
  const id = Number(clean(form.get("id"), 12));
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function owners(c: Client, except: number): Promise<number> {
  const r = await c.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM admins WHERE role = 'owner' AND disabled_at IS NULL AND id <> $1",
    [except],
  );
  return r.rows[0].n;
}

/** Email the link when the shop can send mail to anyone; the owner always
 *  sees it once too, to send another way if mail is off or slow. */
async function deliver(email: string, name: string, link: string, reset: boolean): Promise<boolean> {
  if (!resendOn() || !senderVerified()) return false;
  return sendMail(
    {
      to: email,
      subject: reset ? "Choose a new password for the ArpenArt admin" : "You are invited to the ArpenArt admin",
      text: [
        `Hello ${name},`,
        "",
        reset
          ? "Open this link to choose a new password and set up your authenticator app again:"
          : "Open this link to choose your password and set up an authenticator app:",
        link,
        "",
        "The link works once, for 48 hours. If you did not expect this email, you can ignore it.",
      ].join("\n"),
    },
    `admin-invite-${crypto.randomUUID()}`,
    Date.now() + 15_000,
  );
}

export async function inviteAdmin(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin("owner");
  const email = cleanEmail(form.get("email"));
  const name = cleanName(form.get("name"));
  const role = clean(form.get("role"), 10) === "owner" ? "owner" : "helper";
  if (!emailOk(email)) return { error: "Write a valid email address." };
  if (!name) return { error: "Write their name (it is shown in order history)." };
  const path = await db(async (c) => {
    const exists = await c.query("SELECT 1 FROM admins WHERE email = $1", [email]);
    if (exists.rows.length) return null;
    const p = await createInvite(c, { email, name, role, createdById: me.id });
    await logEvent(c, me.id, "invite", `${role} ${name}`);
    return p;
  });
  if (!path) return { error: "That email already has an account. Use “New setup link” beside it instead." };
  const link = (await base()) + path;
  const mailed = await deliver(email, name, link, false);
  return { ok: mailed ? `Invitation emailed to ${email}.` : "Invitation made. Email is not set up, so send the link yourself.", link };
}

const NOT_FOUND = "not-found";
const TURNED_OFF = "turned-off";

export async function resetAdmin(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin("owner");
  const id = idOf(form);
  if (id === null) return { error: "Not found." };
  const out = await db(async (c) => {
    const r = await c.query<{ email: string; name: string; role: "owner" | "helper"; off: boolean }>(
      "SELECT email, name, role, disabled_at IS NOT NULL AS off FROM admins WHERE id = $1",
      [id],
    );
    const row = r.rows[0];
    if (!row) return NOT_FOUND;
    // finishing the link would not turn the account on: it would only look
    // like it worked, and every sign-in would then fail
    if (row.off) return TURNED_OFF;
    const a = { email: row.email, name: row.name, role: row.role };
    const p = await createInvite(c, { ...a, createdById: me.id });
    await logEvent(c, me.id, "invite", `new setup link for ${a.name}`);
    return { ...a, path: p };
  });
  if (out === NOT_FOUND) return { error: "Not found." };
  if (out === TURNED_OFF) return { error: "This account is turned off. Turn it on first, then make a new setup link." };
  const link = (await base()) + out.path;
  const mailed = await deliver(out.email, out.name, link, true);
  return {
    ok: mailed ? `Link emailed to ${out.email}. Their current password works until they use it.` : "Link made. Send it to them yourself.",
    link,
  };
}

export async function setDisabled(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin("owner");
  const id = idOf(form);
  if (id === null) return { error: "Not found." };
  const off = clean(form.get("off"), 5) === "1";
  if (id === me.id) return { error: "You cannot turn off your own account." };
  const err = await db(async (c) => {
    const r = await c.query<{ role: string; name: string }>("SELECT role, name FROM admins WHERE id = $1 FOR UPDATE", [id]);
    const a = r.rows[0];
    if (!a) return "Not found.";
    if (off && a.role === "owner" && (await owners(c, id)) === 0) return "This is the last owner; it cannot be turned off.";
    await c.query("UPDATE admins SET disabled_at = CASE WHEN $2 THEN now() ELSE NULL END WHERE id = $1", [id, off]);
    if (off) {
      await c.query("DELETE FROM admin_sessions WHERE admin_id = $1", [id]);
      // a setup link still out would let them set a password for nothing
      await c.query(
        "UPDATE admin_invites SET used_at = now() WHERE used_at IS NULL AND email = (SELECT email FROM admins WHERE id = $1)",
        [id],
      );
    }
    await logEvent(c, me.id, off ? "disable" : "enable", a.name);
    return null;
  });
  if (err) return { error: err };
  return { ok: off ? "Turned off and signed out everywhere." : "Turned on." };
}

export async function setRole(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin("owner");
  const id = idOf(form);
  if (id === null) return { error: "Not found." };
  const role = clean(form.get("role"), 10) === "owner" ? "owner" : "helper";
  const err = await db(async (c) => {
    const r = await c.query<{ role: string; name: string }>("SELECT role, name FROM admins WHERE id = $1 FOR UPDATE", [id]);
    const a = r.rows[0];
    if (!a) return "Not found.";
    if (a.role === role) return null;
    if (role === "helper" && (await owners(c, id)) === 0) return "There must be at least one owner.";
    await c.query("UPDATE admins SET role = $2 WHERE id = $1", [id, role]);
    await logEvent(c, me.id, "role", `${a.name}: ${a.role} → ${role}`);
    return null;
  });
  if (err) return { error: err };
  return { ok: "Role changed." };
}

export async function cancelInvite(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin("owner");
  const id = idOf(form);
  if (id === null) return { error: "Not found." };
  await db((c) => c.query("UPDATE admin_invites SET used_at = now() WHERE id = $1 AND used_at IS NULL", [id]));
  return { ok: "Link cancelled." };
}
