import { connection } from "next/server";
import { applyEdits, NO_EDITS, type Edits } from "@/lib/catalogue";
import { inTransaction } from "./db";

// ============================================================================
// THE ADMIN PANEL'S CATALOGUE EDITS, read from the database for the shop.
//
//  · ONE READ PER MINUTE per Worker: the edits are kept for 60 seconds, so an
//    edit reaches every visitor within about a minute. The panel forgets them
//    at once after a save (forgetEdits), so the person who saved sees it.
//    Orders read them fresh every time (catalogue({ fresh: true })).
//  · THE SHOP NEVER BREAKS FOR THE PANEL: with no database, or a database
//    that fails, the last edits read are used, and before any were read the
//    code's own values (NO_EDITS).
//  · catalogue() also marks the page as made for each visit (connection()):
//    a page built once at deploy could never show an edit.
// ============================================================================

const KEEP_MS = 60_000;
// n: which read made them. Requests share these objects, so an older read
// that ends late must not replace a newer one.
let kept: { at: number; n: number; edits: Edits } | null = null;
let reading: Promise<Edits> | null = null;
let reads = 0;

type Row = { scope: "line" | "option" | "item" | "added"; key: string; field: string; value: unknown; at: string };

async function read(): Promise<Edits> {
  const r = await inTransaction((c) =>
    c.query<Row>(
      `SELECT scope, key, field, value, (extract(epoch FROM changed_at) * 1000)::bigint::text AS at
         FROM catalogue_edits ORDER BY scope, key, field`,
    ),
  );
  if (!r.ok) {
    // "off": no database configured, which is a normal state, not a failure
    if (r.code !== "off") console.warn(`catalogue edits not read (${r.code}); the shop shows the last ones it had`);
    return kept?.edits ?? NO_EDITS;
  }
  const edits: Edits = { v: "", lines: {}, options: {}, items: {}, added: {} };
  let newest = "0";
  for (const row of r.value.rows) {
    if (BigInt(row.at) > BigInt(newest)) newest = row.at;
    if (row.scope === "added") {
      if (row.field === "item") edits.added[row.key] = row.value as Edits["added"][string];
      continue;
    }
    const group = row.scope === "line" ? edits.lines : row.scope === "option" ? edits.options : edits.items;
    ((group[row.key] ??= {}) as Record<string, unknown>)[row.field] = row.value;
  }
  // a deleted row changes the count; a changed one changes the newest time
  edits.v = `${r.value.rows.length}:${newest}`;
  return edits;
}

async function readAndKeep(): Promise<Edits> {
  const n = ++reads;
  const edits = await read();
  if (!kept || n > kept.n) kept = { at: Date.now(), n, edits };
  return kept.edits;
}

/** The current edits, applied to the shop's objects. Call it before reading
 *  the catalogue on the server: in a page, its generateMetadata, a route.
 *  fresh: read the database now, not the copy kept for a minute. The order
 *  route uses it, so an order never gets an old price, or an item that was
 *  just hidden or sold out. */
export async function catalogue(opts?: { fresh?: boolean }): Promise<Edits> {
  await connection();
  if (opts?.fresh) await readAndKeep();
  else if (!kept || Date.now() - kept.at > KEEP_MS) {
    reading ??= readAndKeep().finally(() => (reading = null));
    await reading;
  }
  const edits = kept?.edits ?? NO_EDITS;
  applyEdits(edits);
  return edits;
}

/** after a save in the panel: the next page reads the database again */
export function forgetEdits() {
  kept = null;
}
