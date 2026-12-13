import { Client } from "pg";

// ============================================================================
// ORDERS AND MESSAGES INTO THE DATABASE. prisma/README.md describes the tables;
// this file only adds rows, with plain SQL through the `pg` driver (Prisma
// stays the tool for migrations, the import and Studio: its client is not yet
// proven inside a Cloudflare Worker).
//
//  · OFF UNLESS A DATABASE IS CONFIGURED. On Cloudflare the address comes from
//    the Hyperdrive binding HYPERDRIVE (wrangler.jsonc), which keeps the
//    password out of the code and the connection to Neon warm; anywhere else
//    (a developer's computer) from DATABASE_URL. With neither, nothing is
//    saved and the routes work exactly as before. CI sets neither.
//  · A DATABASE PROBLEM NEVER COSTS AN ORDER. Saving is tried before the
//    emails; if it fails or takes too long, the order is still emailed and the
//    route still answers. The log gets a short code, never personal data.
//  · ONE TRANSACTION per order: the customer, the order, its lines and its
//    first history entry are saved together or not at all.
// ============================================================================

/** a whole save, connection included, may take this long */
const SAVE_MS = 8_000;

const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

type HyperdriveEnv = { HYPERDRIVE?: { connectionString?: string } };

export async function address(): Promise<string | undefined> {
  if (onWorkers) {
    try {
      const { getCloudflareContext } = await import("@opennextjs/cloudflare");
      const env = (await getCloudflareContext({ async: true })).env as HyperdriveEnv;
      return env.HYPERDRIVE?.connectionString || undefined;
    } catch {
      return undefined;
    }
  }
  return process.env.DATABASE_URL?.trim() || undefined;
}

/** true when a database is configured, for /api/health */
export const dbConfigured = async () => !!(await address());

/** A short, safe code for the log: the Postgres error code ("23505"), or the
 *  kind of failure. Never the message, which can hold values. */
const codeOf = (e: unknown) => {
  const c = (e as { code?: unknown })?.code;
  const constraint = (e as { constraint?: unknown })?.constraint;
  if (c === "23505" && constraint === "orders_ref_key") return "ref_taken";
  if (typeof c === "string" && /^[0-9A-Z]{5}$/.test(c)) return `pg_${c}`;
  if (e instanceof Error && e.message === "timeout") return "timeout";
  return "connect_or_query";
};

/** Runs `work` in one transaction on a fresh connection (Hyperdrive wants one
 *  per request), within SAVE_MS. Resolves to the work's result, or to an
 *  error code. */
export async function inTransaction<T>(work: (c: Client) => Promise<T>): Promise<{ ok: true; value: T } | { ok: false; code: string }> {
  const url = await address();
  if (!url) return { ok: false, code: "off" };
  const client = new Client({ connectionString: url, connectionTimeoutMillis: 5_000, statement_timeout: 5_000 });
  // A connection that drops (or, on Workers, the socket closing after end())
  // is reported as an "error" event; with no listener Node and workerd treat
  // it as unhandled. A failed query still rejects, which is what counts.
  client.on("error", () => {});
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), SAVE_MS);
  });
  try {
    const value = await Promise.race([
      (async () => {
        await client.connect();
        await client.query("BEGIN");
        try {
          const v = await work(client);
          await client.query("COMMIT");
          return v;
        } catch (e) {
          await client.query("ROLLBACK").catch(() => {});
          throw e;
        }
      })(),
      timeout,
    ]);
    return { ok: true, value };
  } catch (e) {
    return { ok: false, code: codeOf(e) };
  } finally {
    clearTimeout(timer);
    // awaited: a Worker that answers first tears the socket down mid-close,
    // and that surfaces as an uncaught "socket has been closed"
    await client.end().catch(() => {});
  }
}

/** The customer row for this email (customers hold the email and nothing
 *  else), created on first use. */
async function customerId(c: Client, email: string): Promise<number> {
  const r = await c.query<{ id: number }>(
    `INSERT INTO customers (email) VALUES (lower($1))
     ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
     RETURNING id`,
    [email],
  );
  return r.rows[0].id;
}

/** The variant a cart line names, by the exact rule of prisma/README.md
 *  ("Matching a cart line"): category, cart_art and cart_variant as they
 *  are; for a "Full series set" line that finds nothing, once more with an
 *  empty cart_art. Nothing found is null, never a guess. */
async function variantOf(c: Client, slug: string, art: string, variant: string): Promise<number | null> {
  const find = async (a: string) =>
    (
      await c.query<{ id: number }>(
        "SELECT id FROM variants WHERE category_slug = $1 AND cart_art = $2 AND cart_variant = $3",
        [slug, a, variant],
      )
    ).rows[0]?.id ?? null;
  const exact = await find(art);
  if (exact !== null || !art || !/full series set/i.test(variant)) return exact;
  return find("");
}

const orNull = (s: string | null | undefined) => (s ? s : null);

export type SavedLine = {
  slug: string;
  art: string | null;
  variant: string | null;
  qty: number;
  unit: number | null;
  sum: number | null;
  name: string;
  /** the buyer's words, as the buyer's copy names the line */
  label: string;
  /** Arpine's own file number, where it differs from the shop's */
  sourceFile: string | null;
  picture: string | null;
  page: string;
};

export type SavedOrder = {
  ref: string;
  key: string;
  name: string;
  email: string;
  phone: string;
  note: string;
  consent: boolean;
  delivery: { id: string; label: string; eta: string; price: number; address: boolean };
  address: string;
  city: string;
  postcode: string;
  country: string;
  goods: number;
  total: number;
  unpriced: number;
  lines: SavedLine[];
};

/** Saves one order. `newRef` makes another reference when the first is
 *  already taken (five characters from 32: rare, but possible); the saved
 *  reference is returned, and the emails must use that one. */
export async function saveOrder(o: SavedOrder, newRef: () => string): Promise<{ saved: boolean; ref: string; code?: string }> {
  let ref = o.ref;
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await inTransaction(async (c) => {
      const customer = await customerId(c, o.email);
      const needs = o.delivery.address;
      const order = await c.query<{ id: number }>(
        `INSERT INTO orders (
           ref, idempotency_key, customer_id, name, email, phone, note, consent_at,
           delivery_id, delivery_label, delivery_eta, delivery_price, delivery_needs_address,
           address, city, postcode, country, goods_total, site_total, unpriced_lines
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
         RETURNING id`,
        [
          ref,
          o.key,
          customer,
          o.name,
          o.email,
          o.phone,
          orNull(o.note),
          o.consent ? new Date() : null,
          o.delivery.id,
          o.delivery.label,
          o.delivery.eta,
          o.delivery.price,
          needs,
          needs ? orNull(o.address) : null,
          needs ? orNull(o.city) : null,
          needs ? orNull(o.postcode) : null,
          needs ? orNull(o.country) : null,
          o.goods,
          o.total,
          o.unpriced,
        ],
      );
      const orderId = order.rows[0].id;
      for (const [position, l] of o.lines.entries()) {
        const art = l.art ?? "";
        const variant = l.variant ?? "";
        await c.query(
          `INSERT INTO order_lines (
             order_id, position, category_slug, item_code, option_label, variant_id,
             qty, unit_price, line_total, name, label, source_file, picture_url, page_url
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
          [
            orderId,
            position,
            l.slug,
            art,
            variant,
            await variantOf(c, l.slug, art, variant),
            l.qty,
            l.unit,
            l.sum,
            l.name,
            l.label,
            l.sourceFile,
            l.picture,
            l.page,
          ],
        );
      }
      await c.query("INSERT INTO order_events (order_id, kind, actor) VALUES ($1, 'created', 'site')", [orderId]);
    });
    if (r.ok) return { saved: true, ref };
    // the reference was taken: try again with a new one; any other failure ends it
    if (r.code !== "ref_taken") return { saved: false, ref, code: r.code };
    ref = newRef();
  }
  return { saved: false, ref, code: "ref_taken" };
}

/** Saves one contact message. */
export async function saveMessage(m: { name: string; email: string; message: string }): Promise<{ saved: boolean; code?: string }> {
  const r = await inTransaction(async (c) => {
    const customer = await customerId(c, m.email);
    await c.query(
      "INSERT INTO contact_messages (customer_id, name, email, message, consent_at) VALUES ($1, $2, $3, $4, now())",
      [customer, m.name, m.email, m.message],
    );
  });
  return r.ok ? { saved: true } : { saved: false, code: r.code };
}
