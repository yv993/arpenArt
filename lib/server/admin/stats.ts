import type { Client } from "pg";
import { EARNING } from "./rules";
import type { OrderRow } from "./orders";

// ============================================================================
// THE DASHBOARD'S FIGURES. Days and months are counted in Armenia's time
// (Asia/Yerevan), the shop's own calendar, whatever the server's clock zone.
//
//  · INCOME = what Arpine confirmed (confirmed_total), or what the site showed
//    (site_total) when she has not written one, for orders that are paid,
//    sent, collected or done. Never cancelled or unpaid ones.
// ============================================================================

const TZ = "Asia/Yerevan";
const income = `COALESCE(confirmed_total, site_total)`;

export type Stats = {
  waiting: number;
  confirmed: number;
  toSend: number;
  ordersThisMonth: number;
  ordersLastMonth: number;
  incomeThisMonth: number;
  incomeLastMonth: number;
  incomeAll: number;
  newMessages: number;
  failedEmails: number;
  perDay: { day: string; orders: number }[];
  top: { name: string; qty: number }[];
  latest: OrderRow[];
};

export async function dashboard(c: Client): Promise<Stats> {
  const counts = await c.query<{
    waiting: number;
    confirmed: number;
    to_send: number;
    this_month: number;
    last_month: number;
    income_this: string;
    income_last: string;
    income_all: string;
  }>(
    `WITH b AS (
       SELECT date_trunc('month', now() AT TIME ZONE $1) AS this_m,
              date_trunc('month', now() AT TIME ZONE $1) - interval '1 month' AS last_m
     )
     SELECT
       count(*) FILTER (WHERE status = 'received')::int AS waiting,
       count(*) FILTER (WHERE status = 'confirmed')::int AS confirmed,
       count(*) FILTER (WHERE status = 'paid')::int AS to_send,
       count(*) FILTER (WHERE status <> 'cancelled' AND (created_at AT TIME ZONE $1) >= b.this_m)::int AS this_month,
       count(*) FILTER (WHERE status <> 'cancelled' AND (created_at AT TIME ZONE $1) >= b.last_m
                          AND (created_at AT TIME ZONE $1) < b.this_m)::int AS last_month,
       COALESCE(sum(${income}) FILTER (WHERE status = ANY($2) AND (created_at AT TIME ZONE $1) >= b.this_m), 0) AS income_this,
       COALESCE(sum(${income}) FILTER (WHERE status = ANY($2) AND (created_at AT TIME ZONE $1) >= b.last_m
                                         AND (created_at AT TIME ZONE $1) < b.this_m), 0) AS income_last,
       COALESCE(sum(${income}) FILTER (WHERE status = ANY($2)), 0) AS income_all
     FROM orders, b
     GROUP BY b.this_m, b.last_m`,
    [TZ, EARNING],
  );
  const k = counts.rows[0];

  const perDay = await c.query<{ day: string; orders: number }>(
    `SELECT to_char(d, 'YYYY-MM-DD') AS day,
            (SELECT count(*) FROM orders o
              WHERE o.status <> 'cancelled' AND (o.created_at AT TIME ZONE $1)::date = d::date)::int AS orders
       FROM generate_series((now() AT TIME ZONE $1)::date - 29, (now() AT TIME ZONE $1)::date, interval '1 day') AS d
      ORDER BY d`,
    [TZ],
  );

  const top = await c.query<{ name: string; qty: number }>(
    // by the buyer's own words for the line ("Postcards [Single card]
    // (illustration no. 05)"): which design sold, not only which category
    `SELECT l.label AS name, sum(l.qty)::int AS qty
       FROM order_lines l JOIN orders o ON o.id = l.order_id
      WHERE o.status <> 'cancelled' AND o.created_at > now() - interval '90 days'
      GROUP BY l.label ORDER BY qty DESC, l.label LIMIT 5`,
  );

  const latest = await c.query<OrderRow>(
    `SELECT o.ref, o.created_at, o.status, o.name, o.email, o.phone, o.site_total, o.confirmed_total,
            o.unpriced_lines, o.delivery_label, o.anonymised_at IS NOT NULL AS anonymised,
            COALESCE((SELECT sum(qty) FROM order_lines l WHERE l.order_id = o.id), 0)::int AS items
       FROM orders o ORDER BY o.created_at DESC, o.id DESC LIMIT 10`,
  );

  const other = await c.query<{ messages: number; failed: number }>(
    `SELECT (SELECT count(*) FROM contact_messages WHERE status = 'new')::int AS messages,
            (SELECT count(*) FROM notifications
              WHERE status = 'failed' AND created_at > now() - interval '30 days')::int AS failed`,
  );

  return {
    waiting: k?.waiting ?? 0,
    confirmed: k?.confirmed ?? 0,
    toSend: k?.to_send ?? 0,
    ordersThisMonth: k?.this_month ?? 0,
    ordersLastMonth: k?.last_month ?? 0,
    incomeThisMonth: Number(k?.income_this ?? 0),
    incomeLastMonth: Number(k?.income_last ?? 0),
    incomeAll: Number(k?.income_all ?? 0),
    newMessages: other.rows[0].messages,
    failedEmails: other.rows[0].failed,
    perDay: perDay.rows,
    top: top.rows,
    latest: latest.rows,
  };
}
