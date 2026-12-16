"use server";

import { clean, limited, turnstileOn, verifyTurnstile } from "@/lib/server/intake";
import { hashPassword, passwordProblem } from "@/lib/server/admin/crypto";
import {
  cleanEmail,
  cleanName,
  createInvite,
  emailAllowed,
  emailOk,
  findInvite,
  maskEmail,
} from "@/lib/server/admin/invites";
import type { Role } from "@/lib/server/admin/rules";
import { resendOn, sendMail } from "@/lib/server/mail";
import { adminOn, db, linkBase, logEvent, requestIp } from "@/lib/server/admin/session";
import type { FormState } from "../ui";

// ============================================================================
// ASKING FOR A LINK (/admin/setup with no link): the first time, or after a
// forgotten password. The person writes their email; if it is in
// ADMIN_EMAILS, a one-time link to choose a password is emailed to it.
// Owning the inbox is the proof, so no owner has to invite anyone.
//
//  · THE SAME ANSWER FOR EVERY EMAIL, listed or not, sent or not, so the form
//    never tells a stranger which emails may use the panel.
//  · A NEW ACCOUNT IS AN OWNER: the people in ADMIN_EMAILS run the shop
//    together. An existing account keeps its role and name.
//  · THE LINK WORKS ONCE, FOR 1 HOUR, and replaces any older one. A turned-off
//    account gets none. One link per email per minute; one connection may ask
//    5 times in 15 minutes.
//  · The password is not changed until the link is used, so a link asked for
//    by someone else changes nothing.
// ============================================================================

const LINK_HOURS = 1;
const ASKED = "If this email may use the ArpenArt admin, a link to choose your password is on its way to it. It works once, for 1 hour. Not there in a few minutes? Look in the spam folder.";

export async function requestLink(_: FormState, form: FormData): Promise<FormState> {
  if (!(await adminOn())) return { error: "The admin panel is not set up yet." };
  const ip = await requestIp();
  if (limited("admin-link", ip, 5, 15 * 60_000)) return { error: "Too many tries. Wait 15 minutes, then try again." };
  if (turnstileOn()) {
    const v = await verifyTurnstile(clean(form.get("turnstile"), 2048), ip, Date.now() + 10_000, "admin_link");
    if (!v.ok) return { error: v.message };
  }
  const email = cleanEmail(form.get("email"));
  if (!emailOk(email)) return { error: "Write a valid email address." };
  if (!emailAllowed(email)) return { ok: ASKED };

  const made = await db(async (c) => {
    const a = await c.query<{ id: number; name: string; role: Role; off: boolean }>(
      "SELECT id, name, role, disabled_at IS NOT NULL AS off FROM admins WHERE email = $1",
      [email],
    );
    const account = a.rows[0];
    if (account?.off) return null;
    const recent = await c.query(
      "SELECT 1 FROM admin_invites WHERE email = $1 AND created_at > now() - interval '1 minute'",
      [email],
    );
    if (recent.rows.length) return null;
    const path = await createInvite(c, {
      email,
      name: account?.name ?? (cleanName(email.split("@")[0]) || "Admin"),
      role: account?.role ?? "owner",
      createdById: null,
      hours: LINK_HOURS,
    });
    await logEvent(c, account?.id ?? null, "invite", account ? "asked for a new-password link" : `asked for a setup link: ${maskEmail(email)}`);
    return { path, reset: !!account };
  });
  if (!made) return { ok: ASKED };

  const link = (await linkBase()) + made.path;
  // a developer's computer without Resend: the link goes to the server's log
  if (!resendOn() && process.env.NODE_ENV !== "production") {
    console.info(`[admin] setup link for ${email}: ${link}`);
    return { ok: ASKED };
  }
  const sent = await sendMail(
    {
      to: email,
      subject: made.reset ? "Choose a new password for the ArpenArt admin" : "Set up your ArpenArt admin account",
      text: [
        made.reset ? "Open this link to choose a new password:" : "Open this link to choose your password for the ArpenArt admin:",
        link,
        "",
        `It works once, for ${LINK_HOURS} hour.${made.reset ? " Your old password keeps working until you use it." : ""}`,
        "",
        "If you did not ask for this, you can ignore this email.",
      ].join("\n"),
    },
    `admin-link-${crypto.randomUUID()}`,
    Date.now() + 15_000,
  );
  // the same answer either way (see above); the log says what happened
  if (!sent) console.warn(`[admin] setup link email not sent to ${maskEmail(email)}`);
  return { ok: ASKED };
}

// ============================================================================
// FINISHING A SETUP LINK: the person chooses a password. Then the link is
// spent and the account made (or, for a reset, its password replaced and
// every old session ended). It does not sign the person in: they do that
// next, with the new password and the code sent to their email, which proves
// both the password and the inbox.
// ============================================================================

export async function finishSetup(_: FormState, form: FormData): Promise<FormState> {
  if (!(await adminOn())) return { error: "The admin panel is not set up yet." };
  const ip = await requestIp();
  if (limited("admin-setup", ip, 10, 15 * 60_000)) return { error: "Too many tries. Wait 15 minutes, then try again." };

  const token = clean(form.get("token"), 100);
  const password = String(form.get("password") ?? "").slice(0, 201);
  const repeat = String(form.get("repeat") ?? "").slice(0, 201);

  const invite = await db((c) => findInvite(c, token));
  if (!invite || !emailAllowed(invite.email)) return { error: "This link has expired or was already used. Ask for a new one at /admin/setup." };

  const problem = passwordProblem(password, repeat, invite.email);
  if (problem) return { error: problem };

  const name = cleanName(form.get("name")) || invite.name;
  const hash = await hashPassword(password);

  const done = await db(async (c) => {
    // a turned-off account stays off: setting it up would look like it worked
    // and then every sign-in would fail. Nothing is written, the link is kept.
    const off = await c.query("SELECT 1 FROM admins WHERE email = $1 AND disabled_at IS NOT NULL", [invite.email]);
    if (off.rows.length) return "off";
    // spend the link first: of two tabs sending at once, only one gets here
    const spent = await c.query("UPDATE admin_invites SET used_at = now() WHERE id = $1 AND used_at IS NULL", [invite.id]);
    if (spent.rowCount !== 1) return null;
    const r = await c.query<{ id: number }>(
      `INSERT INTO admins (email, name, role, password_hash)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO UPDATE
         SET password_hash = EXCLUDED.password_hash,
             failed_count = 0,
             locked_until = NULL,
             login_code_hash = NULL,
             login_code_expires_at = NULL
       RETURNING id`,
      [invite.email, name, invite.role, hash],
    );
    const id = r.rows[0].id;
    await c.query("DELETE FROM admin_sessions WHERE admin_id = $1", [id]);
    await logEvent(c, id, "setup", invite.existing ? "new password" : `new ${invite.role} account`);
    return true;
  });
  if (done === "off") return { error: "This account is turned off. Ask the owner to turn it on first." };
  if (!done) return { error: "This link was already used. Ask for a new one at /admin/setup." };
  return { ok: "All set. Your account is ready." };
}
