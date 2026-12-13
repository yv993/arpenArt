"use server";

import { redirect } from "next/navigation";
import type { Client } from "pg";
import { clean, limited, turnstileOn, verifyTurnstile } from "@/lib/server/intake";
import {
  checkPassword,
  checkTotp,
  looksLikeRecovery,
  normaliseRecovery,
  sha256,
  unseal,
} from "@/lib/server/admin/crypto";
import { cleanEmail } from "@/lib/server/admin/invites";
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
import type { FormState } from "../ui";

// ============================================================================
// SIGNING IN: email + password, then the authenticator code.
//
//  · ONE ANSWER FOR EVERY FAILURE of the first step — unknown email, wrong
//    password, account off or locked — so the form never tells a stranger
//    which emails have accounts. checkPassword hashes even when there is no
//    account, so the time taken does not tell either.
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
  password_hash: string | null;
  totp_secret: string | null;
  totp_last_step: string | null;
  locked: boolean;
  disabled_at: Date | null;
};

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

  const token = await db(async (c) => {
    const r = await c.query<AdminRow>(
      `SELECT id, password_hash, totp_secret, totp_last_step, disabled_at,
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
    if (a.disabled_at || !a.totp_secret || a.locked) {
      await logEvent(c, a.id, "login_failed", a.locked ? "while locked" : "account off");
      return null;
    }
    if (!right) {
      await wrongTry(c, a.id, "password");
      return null;
    }
    return newSession(c, a.id, false);
  });
  if (!token) return { error: WRONG };
  await setSessionCookie(token, false);
  redirect("/admin/login");
}

export async function codeStep(_: FormState, form: FormData): Promise<FormState> {
  if (!(await adminOn())) return { error: OFF };
  const me = await currentAdmin();
  if (!me) redirect("/admin/login");
  if (me.full) redirect("/admin");
  const ip = await requestIp();
  if (limited("admin-code", ip, 10, 15 * 60_000)) return { error: BUSY };
  const code = clean(form.get("code"), 40);
  if (!code) return { error: "Write the 6-digit code from your authenticator app." };

  const out = await db(async (c): Promise<{ token: string } | { error: string; out?: true }> => {
    const r = await c.query<AdminRow>(
      `SELECT id, password_hash, totp_secret, totp_last_step, disabled_at,
              (locked_until IS NOT NULL AND locked_until > now()) AS locked
         FROM admins WHERE id = $1 FOR UPDATE`,
      [me.id],
    );
    const a = r.rows[0];
    const endHalf = () => c.query("DELETE FROM admin_sessions WHERE id = $1", [me.sessionId]);
    if (!a || a.disabled_at || a.locked || !a.totp_secret) {
      await endHalf();
      return { error: WRONG, out: true };
    }

    let ok = false;
    if (looksLikeRecovery(code)) {
      const used = await c.query<{ id: number }>(
        `UPDATE admin_recovery_codes SET used_at = now()
          WHERE admin_id = $1 AND code_hash = $2 AND used_at IS NULL RETURNING id`,
        [a.id, await sha256(normaliseRecovery(code))],
      );
      if (used.rows.length) {
        ok = true;
        const left = await c.query<{ n: number }>(
          "SELECT count(*)::int AS n FROM admin_recovery_codes WHERE admin_id = $1 AND used_at IS NULL",
          [a.id],
        );
        await logEvent(c, a.id, "recovery_used", `${left.rows[0].n} left`);
      }
    } else {
      const key = await unseal(a.totp_secret);
      const step = key ? await checkTotp(key, code) : null;
      // a code already used (the same step, or an older one) is refused
      if (step !== null && (a.totp_last_step === null || step > Number(a.totp_last_step))) {
        ok = true;
        await c.query("UPDATE admins SET totp_last_step = $2 WHERE id = $1", [a.id, step]);
      }
    }

    if (!ok) {
      if (await wrongTry(c, a.id, "code")) {
        await endHalf();
        return { error: WRONG, out: true };
      }
      return { error: "That code is not right. Check the newest code in the app and try again." };
    }

    await endHalf();
    await c.query(
      "UPDATE admins SET failed_count = 0, locked_until = NULL, last_login_at = now() WHERE id = $1",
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
  redirect("/admin");
}

/** back to the first step, from the code step */
export async function startOver(): Promise<void> {
  const me = await currentAdmin();
  if (me && !me.full) await db((c) => c.query("DELETE FROM admin_sessions WHERE id = $1", [me.sessionId]));
  await clearSessionCookie();
  redirect("/admin/login");
}
