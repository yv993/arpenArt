import { currentAdmin, db, logEvent } from "@/lib/server/admin/session";

export const dynamic = "force-dynamic";

// THE ORDERS AS CSV, for the owner only. A route handler is not covered by
// the panel layout, so it checks the session itself; anyone else gets a 404,
// as if it were not here.
//
// A cell that starts with = + - @ (or a tab or return) is prefixed with ' so
// a spreadsheet shows it as text instead of running it as a formula — buyers
// type the names and notes.

const TZ = "Asia/Yerevan";
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function cell(v: unknown): string {
  let s = v === null || v === undefined ? "" : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const HEAD = [
  "ref", "placed", "status", "name", "email", "phone", "items", "goods_total", "delivery", "delivery_price",
  "site_total", "unpriced_lines", "confirmed_total", "payment_method", "paid_at", "sent_at", "tracking_number",
  "address", "city", "postcode", "country", "anonymised",
];

export async function GET(req: Request) {
  const me = await currentAdmin();
  if (!me?.full || me.role !== "owner") return new Response("Not found", { status: 404 });
  const url = new URL(req.url);
  const from = url.searchParams.get("from") ?? "";
  const to = url.searchParams.get("to") ?? "";
  if (!DAY.test(from) || !DAY.test(to)) return new Response("Choose both dates.", { status: 400 });

  const rows = await db(async (c) => {
    const r = await c.query(
      `SELECT o.ref, to_char(o.created_at AT TIME ZONE $1, 'YYYY-MM-DD HH24:MI') AS placed, o.status, o.name, o.email, o.phone,
              (SELECT string_agg(l.qty || ' x ' || l.label, '; ' ORDER BY l.position) FROM order_lines l WHERE l.order_id = o.id) AS items,
              o.goods_total, o.delivery_label AS delivery, o.delivery_price, o.site_total, o.unpriced_lines, o.confirmed_total,
              o.payment_method, to_char(o.paid_at AT TIME ZONE $1, 'YYYY-MM-DD HH24:MI') AS paid_at,
              to_char(o.sent_at AT TIME ZONE $1, 'YYYY-MM-DD HH24:MI') AS sent_at, o.tracking_number,
              o.address, o.city, o.postcode, o.country, CASE WHEN o.anonymised_at IS NULL THEN '' ELSE 'yes' END AS anonymised
         FROM orders o
        WHERE (o.created_at AT TIME ZONE $1)::date BETWEEN $2::date AND $3::date
        ORDER BY o.created_at`,
      [TZ, from, to],
    );
    await logEvent(c, me.id, "export", `${r.rows.length} orders, ${from} to ${to}`);
    return r.rows as Record<string, unknown>[];
  });

  // the byte-order mark makes Excel read the file as UTF-8 (Armenian names)
  const body = "﻿" + [HEAD.join(","), ...rows.map((r) => HEAD.map((h) => cell(r[h])).join(","))].join("\r\n") + "\r\n";
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="arpenart-orders-${from}-to-${to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
