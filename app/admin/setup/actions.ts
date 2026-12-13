"use server";

import { clean, limited } from "@/lib/server/intake";
import {
  checkTotp,
  hashPassword,
  newRecoveryCodes,
  normaliseRecovery,
  passwordProblem,
  seal,
  sha256,
  unseal,
} from "@/lib/server/admin/crypto";
import { cleanName, findInvite, setupPurpose } from "@/lib/server/admin/invites";
import { adminOn, db, logEvent, requestIp } from "@/lib/server/admin/session";
import type { FormState } from "../ui";

// ============================================================================
// FINISHING A SETUP LINK: the person chooses a password and proves the
// authenticator works by typing one code. Only then is the link spent, the
// account made (or, for a reset, its password, key and recovery codes
// replaced and every old session ended), and the recovery codes shown — once.
// It does not sign the person in: they do that next, with the new password
// and the next code, which proves both work. (A cookie set here would also
// make Next.js reload this page, and the reloaded page — its link now spent —
// would lose the codes before they were read.)
// ============================================================================

export async function finishSetup(_: FormState, form: FormData): Promise<FormState> {
  if (!(await adminOn())) return { error: "The admin panel is not set up yet." };
  const ip = await requestIp();
  if (limited("admin-setup", ip, 10, 15 * 60_000)) return { error: "Too many tries. Wait 15 minutes, then try again." };

  const token = clean(form.get("token"), 100);
  const sealed = clean(form.get("key"), 400);
  const password = String(form.get("password") ?? "").slice(0, 201);
  const repeat = String(form.get("repeat") ?? "").slice(0, 201);
  const code = clean(form.get("code"), 20);

  const invite = await db((c) => findInvite(c, token));
  if (!invite) return { error: "This link has expired or was already used. Ask the owner for a new one." };

  const problem = passwordProblem(password, repeat, invite.email);
  if (problem) return { error: problem };

  const key = await unseal(sealed, setupPurpose(invite.id));
  if (!key) return { error: "This page is too old. Reload it and scan the new QR code." };
  const step = await checkTotp(key, code);
  if (step === null) {
    return { error: "That code is not right. Check that the phone's time is set automatically, then try the newest code." };
  }

  const name = cleanName(form.get("name")) || invite.name;
  const hash = await hashPassword(password);
  const storedKey = await seal(key);
  const codes = newRecoveryCodes();
  const codeHashes = await Promise.all(codes.map((c) => sha256(normaliseRecovery(c))));

  const done = await db(async (c) => {
    // a turned-off account stays off: setting it up would look like it worked
    // and then every sign-in would fail. Nothing is written, the link is kept.
    const off = await c.query("SELECT 1 FROM admins WHERE email = $1 AND disabled_at IS NOT NULL", [invite.email]);
    if (off.rows.length) return "off";
    // spend the link first: of two tabs sending at once, only one gets here
    const spent = await c.query("UPDATE admin_invites SET used_at = now() WHERE id = $1 AND used_at IS NULL", [invite.id]);
    if (spent.rowCount !== 1) return null;
    const r = await c.query<{ id: number }>(
      `INSERT INTO admins (email, name, role, password_hash, totp_secret, totp_last_step)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (email) DO UPDATE
         SET password_hash = EXCLUDED.password_hash,
             totp_secret = EXCLUDED.totp_secret,
             totp_last_step = EXCLUDED.totp_last_step,
             failed_count = 0,
             locked_until = NULL
       RETURNING id`,
      [invite.email, name, invite.role, hash, storedKey, step],
    );
    const id = r.rows[0].id;
    await c.query("DELETE FROM admin_sessions WHERE admin_id = $1", [id]);
    await c.query("DELETE FROM admin_recovery_codes WHERE admin_id = $1", [id]);
    for (const h of codeHashes) {
      await c.query("INSERT INTO admin_recovery_codes (admin_id, code_hash) VALUES ($1, $2)", [id, h]);
    }
    await logEvent(c, id, "setup", invite.existing ? "new password and authenticator" : `new ${invite.role} account`);
    return true;
  });
  if (done === "off") return { error: "This account is turned off. Ask the owner to turn it on first." };
  if (!done) return { error: "This link was already used. Ask the owner for a new one." };
  return { ok: "All set. Your account is ready.", codes };
}
