import type { Client } from "pg";
import { isStatus, type OrderStatus } from "./rules";

// ============================================================================
// READING ORDERS FOR THE PANEL. Plain SQL through `pg`, like lib/server/db.ts.
// Changes live in app/admin/(panel)/orders/actions.ts.
// ============================================================================

export const PAGE_SIZE = 25;

export type OrderRow = {
  ref: string;
  created_at: Date;
  status: OrderStatus;
  name: string | null;
  email: string | null;
  phone: string | null;
  site_total: number;
  confirmed_total: number | null;
  unpriced_lines: number;
  delivery_label: string;
  items: number;
  anonymised: boolean;
};

/** "%" and "_" typed into the search box are letters, not wildcards */
const likeOf = (q: string) => `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;

export async function listOrders(
  c: Client,
  o: { status?: string; q?: string; page?: number },
): Promise<{ rows: OrderRow[]; total: number; counts: Record<string, number> }> {
  const where: string[] = [];
  const args: unknown[] = [];
  if (o.status && isStatus(o.status)) {
    args.push(o.status);
    where.push(`o.status = $${args.length}`);
  }
  const q = (o.q ?? "").trim().slice(0, 100);
  if (q) {
    args.push(likeOf(q));
    const n = args.length;
    where.push(`(o.ref ILIKE $${n} OR o.name ILIKE $${n} OR o.email ILIKE $${n} OR o.phone ILIKE $${n})`);
  }
  const filter = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const page = Math.max(1, Math.min(10_000, Math.floor(o.page ?? 1)));
  const rows = await c.query<OrderRow>(
    `SELECT o.ref, o.created_at, o.status, o.name, o.email, o.phone, o.site_total, o.confirmed_total,
            o.unpriced_lines, o.delivery_label, o.anonymised_at IS NOT NULL AS anonymised,
            COALESCE((SELECT sum(qty) FROM order_lines l WHERE l.order_id = o.id), 0)::int AS items
       FROM orders o ${filter}
      ORDER BY o.created_at DESC, o.id DESC
      LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
    args,
  );
  const total = await c.query<{ n: number }>(`SELECT count(*)::int AS n FROM orders o ${filter}`, args);
  const counts = await c.query<{ status: string; n: number }>(
    "SELECT status, count(*)::int AS n FROM orders GROUP BY status",
  );
  return {
    rows: rows.rows,
    total: total.rows[0].n,
    counts: Object.fromEntries(counts.rows.map((r) => [r.status, r.n])),
  };
}

/** The order's last change, to the microsecond, as text: a form sends back
 *  the version it showed, and a save is refused when the order has changed
 *  since (someone else saved first). */
export const VERSION = "(extract(epoch FROM updated_at) * 1000000)::bigint::text";

export type OrderDetail = {
  id: number;
  version: string;
  ref: string;
  created_at: Date;
  updated_at: Date;
  status: OrderStatus;
  name: string | null;
  email: string | null;
  phone: string | null;
  note: string | null;
  consent_at: Date | null;
  delivery_label: string;
  delivery_eta: string;
  delivery_price: number;
  delivery_needs_address: boolean;
  address: string | null;
  city: string | null;
  postcode: string | null;
  country: string | null;
  currency: string;
  goods_total: number;
  site_total: number;
  unpriced_lines: number;
  confirmed_total: number | null;
  confirmed_at: Date | null;
  paid_at: Date | null;
  payment_method: string | null;
  sent_at: Date | null;
  tracking_number: string | null;
  admin_note: string | null;
  anonymised_at: Date | null;
};

export type LineRow = {
  position: number;
  name: string;
  label: string;
  qty: number;
  unit_price: number | null;
  line_total: number | null;
  source_file: string | null;
  picture_url: string | null;
  page_url: string;
};

export type EventRow = {
  kind: string;
  from_status: OrderStatus | null;
  to_status: OrderStatus | null;
  amount: number | null;
  actor: string;
  created_at: Date;
};

export type NotificationRow = {
  channel: string;
  status: string;
  attempts: number;
  last_error_code: string | null;
  created_at: Date;
  sent_at: Date | null;
};

export async function getOrder(
  c: Client,
  ref: string,
): Promise<{ order: OrderDetail; lines: LineRow[]; events: EventRow[]; notifications: NotificationRow[] } | null> {
  if (!/^[A-Z0-9-]{1,40}$/i.test(ref)) return null;
  const o = await c.query<OrderDetail>(`SELECT *, ${VERSION} AS version FROM orders WHERE ref = $1`, [ref]);
  const order = o.rows[0];
  if (!order) return null;
  const lines = await c.query<LineRow>(
    `SELECT position, name, label, qty, unit_price, line_total, source_file, picture_url, page_url
       FROM order_lines WHERE order_id = $1 ORDER BY position`,
    [order.id],
  );
  const events = await c.query<EventRow>(
    `SELECT kind, from_status, to_status, amount, actor, created_at
       FROM order_events WHERE order_id = $1 ORDER BY created_at, id`,
    [order.id],
  );
  const notifications = await c.query<NotificationRow>(
    `SELECT channel, status, attempts, last_error_code, created_at, sent_at
       FROM notifications WHERE order_id = $1 ORDER BY created_at, id`,
    [order.id],
  );
  return { order, lines: lines.rows, events: events.rows, notifications: notifications.rows };
}
