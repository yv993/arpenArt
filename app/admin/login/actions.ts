"use server";

import { redirect } from "next/navigation";
import type { Client } from "pg";
import { clean, limited, turnstileOn, verifyTurnstile } from "@/lib/server/intake";
import {
  checkPassword,
  cleanLoginCode,
  LOGIN_CODE_MIN,
  loginCodeHash,
  newLoginCode,
  sameHex,
} from "@/lib/server/admin/crypto";
import { cleanEmail, emailAllowed, emailOk } from "@/lib/server/admin/invites";
import { emailSetupLink, hasPassword, LINK_HOURS } from "@/lib/server/admin/links";
import { loginEmail, setLoginEmail } from "@/lib/server/admin/loginEmail";
import { resendOn, sendMail } from "@/lib/server/mail";
import {
  adminOn,
  clearSessionCookie,
  currentAdmin,
  db,
  logEvent,
  newSession,
  requestIp,
  setSessionCookie,
} from "@/lib/server/admin/session";
import { maskEmail } from "@/lib/server/admin/invites";
import type { FormState } from "../ui";

// ============================================================================
// SIGNING IN: the email, then the password, then a 6-digit code sent to
// that email.
//
//  · THE EMAIL STEP (owner, 2026-12-20: «type the email; the first time
//    send an invitation; if not, the password page, with a reset link by
//    email»). An email in ADMIN_EMAILS whose account has a password gets the
//    password page; every other email — first time, stranger, turned off —
//    gets the same invitation page, and only an allowed first-timer is sent
//    the invitation. So the page shows which emails have a working account
//    (the owner accepted that, 2026-12-20); the password, the emailed code
//    and the lock below still guard the panel.
//  · THE PASSWORD PAGE'S RESET LINK says honestly whether it was sent; the
//    invitation page's "send again" says the same for every email.
//  · ONE ANSWER FOR EVERY FAILURE of the first step — unknown email, wrong
//    password, account off or locked — so the form never tells a stranger
//    which emails have accounts. checkPassword hashes even when there is no
//    account, so the time taken does not tell either.
//  · ONLY THE EMAILS IN ADMIN_EMAILS get past the first step; any other
//    gets the same answer as a wrong password.
//  · THE CODE works once, for 10 minutes; a new one replaces it. It is tied
//    to the account, and only the browser holding the half session reaches
//    the step that takes it.
//  · 5 WRONG PASSWORDS OR CODES IN A ROW lock the account for 15 minutes
//    (stored, so it holds across Workers), and one address may try only 10
//    times in 15 minutes (per Worker instance, like the public forms).
// ============================================================================

const LOCK_AFTER = 5;
const LOCK_MIN = 15;
const WRONG = `The email or password is wrong, or the account is locked for ${LOCK_MIN} minutes after too many tries.`;
const BUSY = "Too many tries from this connection. Wait 15 minutes, then try again.";
const OFF = "The admin panel is not set up yet.";

/** one more wrong try; the 5th locks the account and returns true */
async function wrongTry(c: Client, adminId: number, what: "password" | "code"): Promise<boolean> {
  const r = await c.query<{ failed_count: number }>(
    "UPDATE admins SET failed_count = failed_count + 1 WHERE id = $1 RETURNING failed_count",
    [adminId],
  );
  if ((r.rows[0]?.failed_count ?? 0) < LOCK_AFTER) {
    await logEvent(c, adminId, "login_failed", what);
    return false;
  }
  await c.query(
    "UPDATE admins SET failed_count = 0, locked_until = now() + make_interval(mins => $2) WHERE id = $1",
    [adminId, LOCK_MIN],
  );
  await logEvent(c, adminId, "locked", `${LOCK_AFTER} wrong ${what}s`);
  return true;
}

type AdminRow = {
  id: number;
  email: string;
  password_hash: string | null;
  locked: boolean;
  disabled_at: Date | null;
};

/** A new code for this account, replacing any older one. Returns the code to
 *  send; only its HMAC is stored. */
async function storeCode(c: Client, adminId: number): Promise<string> {
  const code = newLoginCode();
  await c.query(
    `UPDATE admins SET login_code_hash = $2, login_code_sent_at = now(),
            login_code_expires_at = now() + make_interval(mins => $3)
      WHERE id = $1`,
    [adminId, await loginCodeHash(adminId, code), LOGIN_CODE_MIN],
  );
  await logEvent(c, adminId, "code_sent");
  return code;
}

/** Emails the code. On a developer's computer without Resend it is written
 *  to the server's log instead; in production, no mail means no sign-in. */
async function sendCode(email: string, code: string): Promise<boolean> {
  if (!resendOn() && process.env.NODE_ENV !== "production") {
    console.info(`[admin] sign-in code for ${email}: ${code}`);
    return true;
  }
  return sendMail(
    {
      to: email,
      subject: `Your ArpenArt admin code: ${code}`,
      text: [
        `Your code to sign in to the ArpenArt admin is ${code}`,
        "",
        `It works once, for ${LOGIN_CODE_MIN} minutes.`,
        "",
        "If you did not just try to sign in, someone knows your password: change it in the admin, under My account.",
      ].join("\n"),
    },
    `admin-code-${crypto.randomUUID()}`,
    Date.now() + 15_000,
  );
}

const NO_MAIL = "The code email could not be sent. Wait a few minutes, then try again.";

export async function emailStep(_: FormState, form: FormData): Promise<FormState> {
  if (!(await adminOn())) return { error: OFF };
  const ip = await requestIp();
  // it can send a setup link, so the setup page's limits
  if (limited("admin-link", ip, 5, 15 * 60_000)) return { error: BUSY };
  if (turnstileOn()) {
    const v = await verifyTurnstile(clean(form.get("turnstile"), 2048), ip, Date.now() + 10_000, "admin_link");
    if (!v.ok) return { error: v.message };
  }
  const email = cleanEmail(form.get("email"));
  if (!emailOk(email)) return { error: "Write a valid email address." };
  // starts the invitation page's once-a-minute "send again", for every email
  limited("admin-invite-again", email, 1, 60_000);
  if (emailAllowed(email)) await emailSetupLink(email, true);
  await setLoginEmail(email);
  redirect("/admin/login");
}

const AGAIN_WAIT = "An email was sent less than a minute ago. Check your inbox and spam folder first.";

/** "Send the invitation again", from the invitation page. The same answer
 *  for every email, invited or not. */
export async function resendInvite(_: FormState): Promise<FormState> {
  if (!(await adminOn())) return { error: OFF };
  const email = await loginEmail();
  if (!email) redirect("/admin/login");
  const ip = await requestIp();
  if (limited("admin-link", ip, 5, 15 * 60_000)) return { error: BUSY };
  // once a minute per email, for every email alike
  if (limited("admin-invite-again", email, 1, 60_000)) return { error: AGAIN_WAIT };
  if (emailAllowed(email)) await emailSetupLink(email, true);
  return {
    ok: `We sent the invitation again to ${maskEmail(email)}. It works once, for ${LINK_HOURS} hour; the older one no longer works.`,
  };
}

/** "Send me a reset link", from the password page */
export async function resetLink(_: FormState): Promise<FormState> {
  if (!(await adminOn())) return { error: OFF };
  const email = await loginEmail();
  if (!email) redirect("/admin/login");
  const ip = await requestIp();
  if (limited("admin-link", ip, 5, 15 * 60_000)) return { error: BUSY };
  const sentTo = `We sent a link to ${maskEmail(email)} to choose a new password. It works once, for ${LINK_HOURS} hour. Your old password works until you use it.`;
  // only an email with a password has this page; for any other, say the same
  if (!(await hasPassword(email))) return { ok: sentTo };
  const r = await emailSetupLink(email);
  if (r === "recent") return { error: AGAIN_WAIT };
  if (r === "failed") return { error: "The email could not be sent. Wait a few minutes, then try again." };
  return { ok: sentTo };
}

/** back to the email step, from the password or invitation page */
export async function otherEmail(): Promise<void> {
  await setLoginEmail(null);
  redirect("/admin/login");
}

export async function passwordStep(_: FormState, form: FormData): Promise<FormState> {
  if (!(await adminOn())) return { error: OFF };
  const ip = await requestIp();
  if (limited("admin-login", ip, 10, 15 * 60_000)) return { error: BUSY };
  if (turnstileOn()) {
    const v = await verifyTurnstile(clean(form.get("turnstile"), 2048), ip, Date.now() + 10_000, "admin_login");
    if (!v.ok) return { error: v.message };
  }
  const email = cleanEmail(form.get("email"));
  const password = String(form.get("password") ?? "").slice(0, 200);
  if (!email || !password) return { error: "Write your email and password." };

  const out = await db(async (c) => {
    const r = await c.query<AdminRow>(
      `SELECT id, email, password_hash, disabled_at,
              (locked_until IS NOT NULL AND locked_until > now()) AS locked
         FROM admins WHERE email = $1 FOR UPDATE`,
      [email],
    );
    const a = r.rows[0];
    const right = await checkPassword(password, a?.password_hash);
    if (!a) {
      await logEvent(c, null, "login_failed", "unknown email");
      return null;
    }
    if (!emailAllowed(a.email)) {
      await logEvent(c, a.id, "login_failed", "email not in ADMIN_EMAILS");
      return null;
    }
    if (a.disabled_at || !a.password_hash || a.locked) {
      await logEvent(c, a.id, "login_failed", a.locked ? "while locked" : "account off");
      return null;
    }
    if (!right) {
      await wrongTry(c, a.id, "password");
      return null;
    }
    return { token: await newSession(c, a.id, false), code: await storeCode(c, a.id), email: a.email, id: a.id };
  });
  if (!out) return { error: WRONG };
  if (!(await sendCode(out.email, out.code))) {
    // no half session without a code on its way
    await db((c) => c.query("UPDATE admins SET login_code_hash = NULL WHERE id = $1", [out.id]));
    return { error: NO_MAIL };
  }
  await setSessionCookie(out.token, false);
  redirect("/admin/login");
}

/** "Send again", from the code step: at most once a minute */
export async function resendCode(_: FormState): Promise<FormState> {
  if (!(await adminOn())) return { error: OFF };
  const me = await currentAdmin();
  if (!me) redirect("/admin/login");
  if (me.full) redirect("/admin");
  const ip = await requestIp();
  if (limited("admin-code-mail", ip, 5, 15 * 60_000)) return { error: BUSY };
  const code = await db(async (c) => {
    const r = await c.query<{ recent: boolean }>(
      `SELECT (login_code_sent_at IS NOT NULL AND login_code_sent_at > now() - interval '1 minute') AS recent
         FROM admins WHERE id = $1 FOR UPDATE`,
      [me.id],
    );
    if (!r.rows[0] || r.rows[0].recent) return null;
    return storeCode(c, me.id);
  });
  if (!code) return { error: "A code was sent less than a minute ago. Check your inbox and spam folder first." };
  if (!(await sendCode(me.email, code))) return { error: NO_MAIL };
  return { ok: `A new code was sent to ${maskEmail(me.email)}. The older one no longer works.` };
}

export async function codeStep(_: FormState, form: FormData): Promise<FormState> {
  if (!(await adminOn())) return { error: OFF };
  const me = await currentAdmin();
  if (!me) redirect("/admin/login");
  if (me.full) redirect("/admin");
  const ip = await requestIp();
  if (limited("admin-code", ip, 10, 15 * 60_000)) return { error: BUSY };
  const code = cleanLoginCode(form.get("code"));
  if (!code) return { error: "Write the 6-digit code from the email." };

  const out = await db(async (c): Promise<{ token: string } | { error: string; out?: true }> => {
    const r = await c.query<AdminRow & { code_hash: string | null; expired: boolean }>(
      `SELECT id, email, password_hash, disabled_at, login_code_hash AS code_hash,
              (locked_until IS NOT NULL AND locked_until > now()) AS locked,
              (login_code_expires_at IS NULL OR login_code_expires_at <= now()) AS expired
         FROM admins WHERE id = $1 FOR UPDATE`,
      [me.id],
    );
    const a = r.rows[0];
    const endHalf = () => c.query("DELETE FROM admin_sessions WHERE id = $1", [me.sessionId]);
    if (!a || a.disabled_at || a.locked || !a.password_hash || !emailAllowed(a.email)) {
      await endHalf();
      return { error: WRONG, out: true };
    }
    const ok = !!a.code_hash && sameHex(await loginCodeHash(a.id, code), a.code_hash);
    if (ok && a.expired) return { error: "That code has expired. Press Send a new code." };
    if (!ok) {
      if (await wrongTry(c, a.id, "code")) {
        await endHalf();
        return { error: WRONG, out: true };
      }
      return { error: "That code is not right. Check the newest email from ArpenArt and try again." };
    }

    await endHalf();
    // a code works once
    await c.query(
      `UPDATE admins SET failed_count = 0, locked_until = NULL, last_login_at = now(),
              login_code_hash = NULL, login_code_expires_at = NULL
        WHERE id = $1`,
      [a.id],
    );
    // old sessions past their time are cleared on the way
    await c.query("DELETE FROM admin_sessions WHERE expires_at < now()");
    const token = await newSession(c, a.id, true);
    await logEvent(c, a.id, "login");
    return { token };
  });

  if ("error" in out) {
    if (out.out) await clearSessionCookie();
    return { error: out.error };
  }
  await setSessionCookie(out.token, true);
  await setLoginEmail(null);
  redirect("/admin");
}

/** back to the first step, from the code step */
export async function startOver(): Promise<void> {
  const me = await currentAdmin();
  if (me && !me.full) await db((c) => c.query("DELETE FROM admin_sessions WHERE id = $1", [me.sessionId]));
  await clearSessionCookie();
  await setLoginEmail(null);
  redirect("/admin/login");
}
