"use server";

import {
  checkPassword,
  hashPassword,
  newRecoveryCodes,
  normaliseRecovery,
  passwordProblem,
  sha256,
} from "@/lib/server/admin/crypto";
import { db, logEvent, requireAdmin } from "@/lib/server/admin/session";
import type { FormState } from "../../ui";

// Changing your own sign-in. Each asks for the current password again, so a
// browser left signed in is not enough to take the account over.

async function rightPassword(id: number, password: string): Promise<boolean> {
  const r = await db((c) => c.query<{ password_hash: string | null }>("SELECT password_hash FROM admins WHERE id = $1", [id]));
  return checkPassword(password, r.rows[0]?.password_hash);
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const now = String(form.get("current") ?? "").slice(0, 200);
  const next = String(form.get("password") ?? "").slice(0, 201);
  const repeat = String(form.get("repeat") ?? "").slice(0, 201);
  if (!(await rightPassword(me.id, now))) return { error: "Your current password is not right." };
  const problem = passwordProblem(next, repeat, me.email);
  if (problem) return { error: problem };
  const hash = await hashPassword(next);
  await db(async (c) => {
    await c.query("UPDATE admins SET password_hash = $2 WHERE id = $1", [me.id, hash]);
    // every other browser must sign in again with the new password
    await c.query("DELETE FROM admin_sessions WHERE admin_id = $1 AND id <> $2", [me.id, me.sessionId]);
    await logEvent(c, me.id, "password", "changed");
  });
  return { ok: "Password changed. Your other devices were signed out." };
}

export async function newCodes(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin();
  if (!(await rightPassword(me.id, String(form.get("current") ?? "").slice(0, 200)))) {
    return { error: "Your current password is not right." };
  }
  const codes = newRecoveryCodes();
  const hashes = await Promise.all(codes.map((c) => sha256(normaliseRecovery(c))));
  await db(async (c) => {
    await c.query("DELETE FROM admin_recovery_codes WHERE admin_id = $1", [me.id]);
    for (const h of hashes) await c.query("INSERT INTO admin_recovery_codes (admin_id, code_hash) VALUES ($1, $2)", [me.id, h]);
    await logEvent(c, me.id, "recovery_new");
  });
  return { ok: "New codes made. The old ones no longer work.", codes };
}

export async function signOutOthers(): Promise<FormState> {
  const me = await requireAdmin();
  const n = await db(async (c) => {
    const r = await c.query("DELETE FROM admin_sessions WHERE admin_id = $1 AND id <> $2", [me.id, me.sessionId]);
    await logEvent(c, me.id, "logout", "other devices");
    return r.rowCount ?? 0;
  });
  return { ok: n ? `Signed out ${n} other session(s).` : "There were no other sessions." };
}
