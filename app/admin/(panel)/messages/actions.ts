"use server";

import { clean } from "@/lib/server/intake";
import { db, logEvent, requireAdmin } from "@/lib/server/admin/session";
import type { FormState } from "../../ui";

const STATES = ["new", "replied", "archived"] as const;

export async function markMessage(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = Number(clean(form.get("id"), 12));
  const to = clean(form.get("to"), 12);
  if (!Number.isInteger(id) || !(STATES as readonly string[]).includes(to)) return { error: "That change is not allowed." };
  await db((c) => c.query("UPDATE contact_messages SET status = $2 WHERE id = $1", [id, to]));
  return { ok: "Saved." };
}

/** a privacy request: the sender's name, email and message are deleted */
export async function anonymiseMessage(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin("owner");
  const id = Number(clean(form.get("id"), 12));
  if (!Number.isInteger(id)) return { error: "Not found." };
  const done = await db(async (c) => {
    const r = await c.query(
      `UPDATE contact_messages SET customer_id = NULL, name = NULL, email = NULL, message = NULL,
              anonymised_at = now(), status = 'archived'
        WHERE id = $1 AND anonymised_at IS NULL`,
      [id],
    );
    if (r.rowCount === 1) await logEvent(c, me.id, "anonymise", `message ${id}`);
    return r.rowCount === 1;
  });
  return done ? { ok: "Deleted." } : { error: "Already deleted." };
}
