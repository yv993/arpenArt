"use server";

import { clean } from "@/lib/server/intake";
import { canMove, isStatus, STATUS_WORDS } from "@/lib/server/admin/rules";
import { VERSION } from "@/lib/server/admin/orders";
import { db, logEvent, requireAdmin } from "@/lib/server/admin/session";
import type { FormState } from "../../ui";

// ============================================================================
// CHANGING AN ORDER. Every action signs the admin in again (requireAdmin) and
// checks the change against lib/server/admin/rules.ts, whatever the form sent.
//
//  · A STATUS CHANGE is saved only if the order still has the status the
//    admin was looking at: of two people pressing at once, the second is told
//    to reload instead of silently undoing the first. The same for payment,
//    tracking and note: saved only if the order is the version the admin saw.
//  · Every change leaves a line in order_events with the admin's name. The
//    note's text is never copied there: anonymising clears admin_note, and
//    the history must not keep a copy.
// ============================================================================

const CHANGED = "This order was changed meanwhile. Reload the page to see it.";
const GONE = "This order was anonymised; it cannot be changed.";
const KEEP_TOTAL = "The final total cannot be emptied. To change it, write the new number.";

/** a whole number of dram, empty = null, or "bad" */
function amount(v: FormDataEntryValue | null): number | null | "bad" {
  const s = String(v ?? "").replace(/[\s,]/g, "").replace(/amd$/i, "");
  if (!s) return null;
  if (!/^\d{1,9}$/.test(s)) return "bad";
  return Number(s);
}

export async function moveStatus(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const ref = clean(form.get("ref"), 40);
  const from = clean(form.get("from"), 20);
  const to = clean(form.get("to"), 20);
  if (!isStatus(from) || !isStatus(to) || !canMove(from, to, me.role)) {
    return { error: "That change is not allowed." };
  }
  const total = to === "confirmed" ? amount(form.get("total")) : null;
  if (to === "confirmed" && (total === null || total === "bad")) {
    return { error: "Write the final total in dram (numbers only) to confirm the order." };
  }

  const out = await db(async (c) => {
    const r = await c.query<{ id: number; confirmed_total: number | null }>(
      `UPDATE orders SET
         status = $3::order_status,
         confirmed_at = CASE WHEN $3::order_status = 'confirmed' THEN now() ELSE confirmed_at END,
         paid_at = CASE WHEN $3::order_status = 'paid' THEN now() ELSE paid_at END,
         sent_at = CASE WHEN $3::order_status IN ('sent', 'collected') THEN now() ELSE sent_at END,
         updated_at = now()
       WHERE ref = $1 AND status = $2::order_status AND anonymised_at IS NULL
       RETURNING id, confirmed_total`,
      [ref, from, to],
    );
    const o = r.rows[0];
    if (!o) {
      const still = await c.query<{ anonymised: boolean }>(
        "SELECT anonymised_at IS NOT NULL AS anonymised FROM orders WHERE ref = $1",
        [ref],
      );
      return still.rows[0]?.anonymised ? GONE : CHANGED;
    }
    await c.query(
      "INSERT INTO order_events (order_id, kind, from_status, to_status, actor) VALUES ($1, 'status', $2, $3, $4)",
      [o.id, from, to, me.name],
    );
    if (typeof total === "number" && total !== o.confirmed_total) {
      await c.query("UPDATE orders SET confirmed_total = $2 WHERE id = $1", [o.id, total]);
      await c.query(
        "INSERT INTO order_events (order_id, kind, amount, actor) VALUES ($1, 'price', $2, $3)",
        [o.id, total, me.name],
      );
    }
    return null;
  });
  if (out) return { error: out };
  return { ok: `Saved: ${STATUS_WORDS[to]}.`, at: Date.now() };
}

export async function saveDetails(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const ref = clean(form.get("ref"), 40);
  const seen = clean(form.get("version"), 30);
  const total = amount(form.get("total"));
  if (total === "bad") return { error: "The final total must be a whole number of dram." };
  const payment = clean(form.get("payment"), 60) || null;
  const tracking = clean(form.get("tracking"), 80) || null;
  // the note keeps its line breaks; only other control characters go
  const note =
    String(form.get("note") ?? "")
      .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ")
      .trim()
      .slice(0, 2000) || null;

  const out = await db(async (c) => {
    const r = await c.query<{ id: number; confirmed_total: number | null; admin_note: string | null; version: string }>(
      `SELECT id, confirmed_total, admin_note, ${VERSION} AS version
         FROM orders WHERE ref = $1 AND anonymised_at IS NULL FOR UPDATE`,
      [ref],
    );
    const o = r.rows[0];
    if (!o) return GONE;
    if (o.version !== seen) return CHANGED;
    // an agreed price is changed, never emptied: an empty field would erase
    // it with no line in the history
    if (total === null && o.confirmed_total !== null) return KEEP_TOTAL;
    await c.query(
      `UPDATE orders SET confirmed_total = $2, payment_method = $3, tracking_number = $4, admin_note = $5,
              updated_at = now()
        WHERE id = $1`,
      [o.id, total, payment, tracking, note],
    );
    if (total !== o.confirmed_total && total !== null) {
      await c.query("INSERT INTO order_events (order_id, kind, amount, actor) VALUES ($1, 'price', $2, $3)", [
        o.id,
        total,
        me.name,
      ]);
    }
    if ((note ?? "") !== (o.admin_note ?? "")) {
      await c.query("INSERT INTO order_events (order_id, kind, actor) VALUES ($1, 'note', $2)", [o.id, me.name]);
    }
    return null;
  });
  if (out) return { error: out };
  return { ok: "Saved.", at: Date.now() };
}

/** A buyer's privacy request: every personal field is emptied for good. The
 *  owner must type the order number, so it cannot happen by a slip. */
export async function anonymiseOrder(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin("owner");
  const ref = clean(form.get("ref"), 40);
  const typed = clean(form.get("typed"), 40).toUpperCase();
  if (typed !== ref.toUpperCase()) return { error: `Type ${ref} to confirm.` };
  const done = await db(async (c) => {
    const r = await c.query(
      `UPDATE orders SET customer_id = NULL, name = NULL, email = NULL, phone = NULL, note = NULL,
              address = NULL, city = NULL, postcode = NULL, country = NULL, tracking_number = NULL,
              admin_note = NULL, anonymised_at = now(), updated_at = now()
        WHERE ref = $1 AND anonymised_at IS NULL`,
      [ref],
    );
    if (r.rowCount !== 1) return false;
    await logEvent(c, me.id, "anonymise", `order ${ref}`);
    return true;
  });
  if (!done) return { error: GONE };
  return { ok: "The buyer's details were removed from this order." };
}
