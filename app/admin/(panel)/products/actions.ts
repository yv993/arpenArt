"use server";

import type { Client } from "pg";
import { ADDABLE, itemsOf, nextItemId, originalItemName, originalLine, type Pic } from "@/lib/catalogue";
import { categories } from "@/lib/content";
import { clean } from "@/lib/server/intake";
import { catalogue, forgetEdits } from "@/lib/server/catalogue";
import { db, requireAdmin, type AdminUser } from "@/lib/server/admin/session";
import { keepPicture } from "@/lib/server/media";
import type { FormState } from "../../ui";

// ============================================================================
// CHANGING THE SHOP FROM THE PANEL. Each action saves single fields to
// catalogue_edits (lib/catalogue.ts applies them) and writes what changed,
// with the admin's name, to catalogue_changes.
//
//  · A VALUE EQUAL TO THE CODE'S is not stored: its row is deleted, so the
//    code's value shows again and a later change in the code reaches the
//    shop. "Back to original" deletes rows the same way.
//  · Every visitor sees a change within about a minute (lib/server/catalogue.ts
//    keeps the edits that long); the admin who saved sees it at once.
// ============================================================================

type Scope = "line" | "option" | "item" | "added";
const MAX_PRICE = 10_000_000;
const PIC_MAX = 4 * 1024 * 1024;
const THUMB_MAX = 1024 * 1024;

const SAVED = "Saved. Visitors see it within a minute.";

/** text without control characters, trimmed; "" when empty */
const text = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/** a price as the form sends it: a whole number of dram, "" or "bad" */
function amount(v: FormDataEntryValue | null): number | "" | "bad" {
  const s = String(v ?? "").replace(/[\s,]/g, "").replace(/(amd|֏|dram)$/i, "");
  if (!s) return "";
  if (!/^\d{1,8}$/.test(s) || Number(s) > MAX_PRICE) return "bad";
  return Number(s);
}

/** a value as the Changes list says it */
function shown(v: unknown): string | null {
  if (v === undefined) return null;
  if (v === null) return "price in reply";
  if (v === "line") return "the line's price";
  if (typeof v === "boolean") return v ? "yes" : "no";
  // an added item: { name, picture, sort }
  if (typeof v === "object") {
    const name = (v as { name?: unknown }).name;
    return typeof name === "string" && name ? name : "a new item";
  }
  return String(v).slice(0, 300);
}

async function put(c: Client, me: AdminUser, scope: Scope, key: string, field: string, value: unknown, was: unknown) {
  await c.query(
    `INSERT INTO catalogue_edits (scope, key, field, value, changed_by) VALUES ($1, $2, $3, $4::jsonb, $5)
     ON CONFLICT (scope, key, field) DO UPDATE SET value = EXCLUDED.value, changed_by = EXCLUDED.changed_by, changed_at = now()`,
    [scope, key, field, JSON.stringify(value), me.name],
  );
  await history(c, me, scope, key, field, was, value);
}

async function drop(c: Client, me: AdminUser, scope: Scope, key: string, field: string, was: unknown, now: unknown) {
  const r = await c.query("DELETE FROM catalogue_edits WHERE scope = $1 AND key = $2 AND field = $3", [scope, key, field]);
  if (r.rowCount) await history(c, me, scope, key, field, was, now);
}

async function history(c: Client, me: AdminUser, scope: Scope, key: string, field: string, was: unknown, now: unknown) {
  const isPic = (v: unknown) => !!v && typeof v === "object" && "src" in (v as object);
  await c.query(
    `INSERT INTO catalogue_changes (entity, entity_key, field, old_value, new_value, actor) VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      scope === "line" || scope === "option" ? "category" : "product",
      key,
      scope === "option" ? `price of ${key.split("/").slice(1).join("/")}` : scope === "added" ? "new item" : field,
      isPic(was) ? "a picture" : shown(was),
      isPic(now) ? "a new picture" : shown(now),
      me.name,
    ],
  );
}

/** the line this form names, as the shop has it now; null = none */
async function lineOf(form: FormData) {
  await catalogue();
  const slug = clean(form.get("slug"), 40);
  const cat = categories.find((c) => c.slug === slug);
  const base = originalLine(slug);
  return cat && base ? { cat, base, slug } : null;
}

/** the database's edits for one key, by field */
async function editsOf(c: Client, scope: Scope, key: string): Promise<Record<string, unknown>> {
  const r = await c.query<{ field: string; value: unknown }>(
    "SELECT field, value FROM catalogue_edits WHERE scope = $1 AND key = $2",
    [scope, key],
  );
  return Object.fromEntries(r.rows.map((row) => [row.field, row.value]));
}

async function done(): Promise<FormState> {
  forgetEdits();
  await catalogue();
  return { ok: SAVED };
}

// ---- a line ----------------------------------------------------------------

export async function saveLine(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const line = await lineOf(form);
  if (!line) return { error: "Not found." };
  const { cat, base, slug } = line;

  const name = text(form.get("name"), 60);
  const blurb = text(form.get("blurb"), 400);
  const reply = form.get("reply") === "on";
  const price = amount(form.get("price"));
  const status = clean(form.get("status"), 10);
  if (!name) return { error: "Write the line's name." };
  if (!blurb) return { error: "Write the short text under the name." };
  if (price === "bad") return { error: "The price must be a whole number of dram, like 1500." };
  if (!reply && price === "") return { error: "Write a price, or tick “Price in Arpine's reply”." };
  const want = {
    name,
    blurb,
    price: reply ? null : (price as number),
    status: base.status === "open" && (status === "open" || status === "soon") ? status : base.status,
  };
  const was = { name: cat.name, blurb: cat.blurb, price: cat.from, status: cat.status };
  const code: Record<string, unknown> = { name: base.name, blurb: base.blurb, price: base.from, status: base.status };

  await db(async (c) => {
    for (const field of ["name", "blurb", "price", "status"] as const) {
      if (want[field] === was[field]) continue;
      if (want[field] === code[field]) await drop(c, me, "line", slug, field, was[field], want[field]);
      else await put(c, me, "line", slug, field, want[field], was[field]);
    }
  });
  return done();
}

export async function saveOptions(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const line = await lineOf(form);
  if (!line?.cat.variants) return { error: "Not found." };
  const { cat, base, slug } = line;
  const options = cat.variants!.options;

  type Want = number | null | "line";
  const wants: [string, Want][] = [];
  for (let i = 0; i < options.length; i++) {
    const reply = form.get(`reply${i}`) === "on";
    const p = amount(form.get(`price${i}`));
    if (p === "bad") return { error: `The price of “${options[i]}” must be a whole number of dram.` };
    wants.push([options[i], reply ? null : p === "" ? "line" : p]);
  }
  await db(async (c) => {
    for (const [option, want] of wants) {
      const has = (p?: Record<string, number | null>) => !!p && Object.prototype.hasOwnProperty.call(p, option);
      const now: Want = has(cat.variants!.prices) ? cat.variants!.prices![option] : "line";
      const code: Want = has(base.prices) ? base.prices![option] : "line";
      if (want === now) continue;
      const key = `${slug}/${option}`;
      if (want === code) await drop(c, me, "option", key, "price", now, want);
      else await put(c, me, "option", key, "price", want, now);
    }
  });
  return done();
}

// ---- an item ---------------------------------------------------------------

async function itemOf(form: FormData) {
  const line = await lineOf(form);
  if (!line) return null;
  const id = clean(form.get("id"), 8);
  const item = itemsOf(line.slug).find((i) => i.id === id);
  return item ? { ...line, item } : null;
}

export async function saveItem(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const found = await itemOf(form);
  if (!found) return { error: "Not found." };
  const { slug, item } = found;
  const key = `${slug}/${item.id}`;
  const reply = form.get("reply") === "on";
  const price = amount(form.get("price"));
  if (price === "bad") return { error: "The price must be a whole number of dram, or empty for the line's price." };
  const name = item.nameEditable ? text(form.get("name"), 60) : "";
  const want: Record<string, unknown> = {
    // empty = the line's (or option's) price: no row
    price: reply ? null : price === "" ? undefined : price,
    soldOut: form.get("soldOut") === "on" ? true : undefined,
    hidden: form.get("hidden") === "on" ? true : undefined,
  };

  await db(async (c) => {
    const had = await editsOf(c, "item", key);
    for (const field of ["price", "soldOut", "hidden"]) {
      if (want[field] === had[field]) continue;
      if (want[field] === undefined) await drop(c, me, "item", key, field, had[field], undefined);
      else await put(c, me, "item", key, field, want[field], had[field]);
    }
    if (item.nameEditable) {
      if (item.added) {
        // an added item keeps its name with its picture
        const a = await editsOf(c, "added", key);
        const row = a.item as { name?: string } | undefined;
        if (row && (row.name ?? "") !== name) await put(c, me, "added", key, "item", { ...row, name: name || undefined }, row);
      } else {
        const same = !name || name === originalItemName(slug, item.id);
        if (same && had.name !== undefined) await drop(c, me, "item", key, "name", had.name, undefined);
        else if (!same && had.name !== name) await put(c, me, "item", key, "name", name, had.name ?? item.label);
      }
    }
  });
  return done();
}

export async function resetItem(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const found = await itemOf(form);
  if (!found) return { error: "Not found." };
  const key = `${found.slug}/${found.item.id}`;
  await db(async (c) => {
    const had = await editsOf(c, "item", key);
    for (const [field, value] of Object.entries(had)) await drop(c, me, "item", key, field, value, "back to original");
  });
  return done();
}

export async function resetLineField(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const line = await lineOf(form);
  if (!line) return { error: "Not found." };
  const scope = clean(form.get("scope"), 10) === "option" ? "option" : "line";
  const key = scope === "option" ? `${line.slug}/${clean(form.get("option"), 60)}` : line.slug;
  const field = clean(form.get("field"), 20);
  if (!["name", "blurb", "price", "status", "cover"].includes(field)) return { error: "Not found." };
  await db(async (c) => {
    const had = await editsOf(c, scope, key);
    if (field in had) await drop(c, me, scope, key, field, had[field], "back to original");
  });
  return done();
}

// ---- pictures --------------------------------------------------------------

/** the picture a form sends: the large file, its small copy and their facts */
async function pictureOf(form: FormData): Promise<Pic | string> {
  const full = form.get("full");
  const thumb = form.get("thumb");
  if (!(full instanceof Blob) || !(thumb instanceof Blob) || !full.size || !thumb.size) return "Choose a picture first.";
  if (full.size > PIC_MAX || thumb.size > THUMB_MAX) return "That picture is too large even after shrinking. Try another one.";
  const w = Number(form.get("w"));
  const h = Number(form.get("h"));
  const tw = Number(form.get("tw"));
  const avg = String(form.get("avg") ?? "");
  const ok = (n: number) => Number.isInteger(n) && n > 0 && n <= 8000;
  if (!ok(w) || !ok(h) || !ok(tw) || !/^#[0-9a-f]{6}$/.test(avg)) return "That picture could not be read. Try another one.";
  try {
    const src = await keepPicture(new Uint8Array(await full.arrayBuffer()), false);
    const small = await keepPicture(new Uint8Array(await thumb.arrayBuffer()), true);
    return { src, thumb: small, w, h, thumbW: tw, avg, alpha: form.get("alpha") === "1" };
  } catch (e) {
    console.error("admin picture upload failed", e);
    return "The picture could not be saved. Use a JPEG, PNG or WebP picture and try again.";
  }
}

export async function setPicture(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const target = clean(form.get("target"), 10);
  if (target === "add") return addItem(me, form);
  const line = await lineOf(form);
  if (!line) return { error: "Not found." };
  let scope: Scope;
  let key: string;
  let field: string;
  if (target === "cover") {
    [scope, key, field] = ["line", line.slug, "cover"];
  } else {
    const item = itemsOf(line.slug).find((i) => i.id === clean(form.get("id"), 8));
    if (!item?.pictureEditable) return { error: "Not found." };
    [scope, key, field] = item.added ? ["added", `${line.slug}/${item.id}`, "item"] : ["item", `${line.slug}/${item.id}`, "picture"];
  }
  const pic = await pictureOf(form);
  if (typeof pic === "string") return { error: pic };
  await db(async (c) => {
    const had = await editsOf(c, scope, key);
    if (scope === "added") {
      const row = had.item as { name?: string; sort: number } | undefined;
      if (row) await put(c, me, "added", key, "item", { ...row, picture: pic }, had.item);
    } else {
      await put(c, me, scope, key, field, pic, had[field] ?? "the original picture");
    }
  });
  return done();
}

async function addItem(me: AdminUser, form: FormData): Promise<FormState> {
  const line = await lineOf(form);
  if (!line || !ADDABLE.has(line.slug)) return { error: "New items cannot be added to this line here." };
  const name = text(form.get("name"), 60);
  const pic = await pictureOf(form);
  if (typeof pic === "string") return { error: pic };
  // the newest edits, so the next number is right
  forgetEdits();
  await catalogue();
  const id = await db(async (c) => {
    // one addition at a time: two at once must not take the same number
    await c.query("SELECT pg_advisory_xact_lock(728105)");
    const taken = await c.query<{ key: string }>("SELECT key FROM catalogue_edits WHERE scope = 'added' AND key LIKE $1", [`${line.slug}/%`]);
    let next = nextItemId(line.slug);
    while (taken.rows.some((r) => r.key === `${line.slug}/${next}`)) next = String(Number(next) + 1).padStart(2, "0");
    const key = `${line.slug}/${next}`;
    await put(c, me, "added", key, "item", { name: name || undefined, picture: pic, sort: Date.now() }, undefined);
    // a product and a variant, so an order line for it links to the catalogue
    // like every other (lib/server/db.ts variantOf); skipped where the import
    // has not filled the catalogue tables
    await c.query(
      `INSERT INTO products (category_slug, code, name, status, sort)
       SELECT $1, $2, $3, 'active', 1000 WHERE EXISTS (SELECT 1 FROM categories WHERE slug = $1)
       ON CONFLICT (category_slug, code) DO NOTHING`,
      [line.slug, next, name || null],
    );
    await c.query(
      `INSERT INTO variants (product_id, category_slug, sku, cart_art)
       SELECT id, category_slug, $3, $2 FROM products WHERE category_slug = $1 AND code = $2
       ON CONFLICT DO NOTHING`,
      [line.slug, next, `${line.slug}-${next}`.toUpperCase().replace(/[^A-Z0-9]+/g, "-")],
    );
    return next;
  });
  forgetEdits();
  await catalogue();
  return { ok: `Added as no. ${id}. Visitors see it within a minute.` };
}

export async function removeAdded(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const found = await itemOf(form);
  if (!found?.item.added) return { error: "Only an item added here can be removed. Hide the others instead." };
  const key = `${found.slug}/${found.item.id}`;
  await db(async (c) => {
    const had = await editsOf(c, "added", key);
    await drop(c, me, "added", key, "item", had.item, "removed");
    const items = await editsOf(c, "item", key);
    for (const [field, value] of Object.entries(items)) await drop(c, me, "item", key, field, value, undefined);
    // kept, for the orders that name it
    await c.query("UPDATE products SET status = 'archived' WHERE category_slug = $1 AND code = $2", [found.slug, found.item.id]);
  });
  return done();
}
