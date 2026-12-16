import artworks from "./artworks.json";
import products from "./products.json";
import {
  categories,
  covers,
  ETERNAL,
  itemNames,
  itemPrices,
  ownItemMedia,
  ownItemWord,
  scarfDesigns,
  soldOut,
  stickerSheets,
  withheldArt,
} from "./content";

// ============================================================================
// THE SHOP AS THE ADMIN PANEL LEFT IT. The code (content.ts, products.json)
// holds the shop's own values; the panel saves changes to single fields in
// the database (catalogue_edits). applyEdits() writes those changes INTO the
// code's objects, in place, so every page and component that already reads
// them shows the edited shop without being rewritten. It first puts back the
// code's values, so a deleted edit is undone, and it does nothing when the
// same set of edits was applied last.
//
// The server reads the edits (lib/server/catalogue.ts) and applies them
// before a page or the order route reads the shop; the root layout hands the
// same edits to the browser, which applies them before its first render
// (components/CatalogueSync.tsx). Both sides then agree, prices included.
//
// Plain module, no "use client" and no server code: both sides import it.
// ============================================================================

/** one picture, as products.json describes it */
export type Pic = {
  src: string;
  thumb: string;
  w: number;
  h: number;
  thumbW?: number;
  avg: string;
  alpha: boolean;
};

export type LineStatus = "open" | "soon";

export type LineEdit = { name?: string; blurb?: string; price?: number | null; status?: LineStatus; cover?: Pic };
export type ItemEdit = { name?: string; price?: number | null; soldOut?: boolean; hidden?: boolean; picture?: Pic };
export type AddedItem = { name?: string; picture: Pic; sort: number };

export type Edits = {
  /** changes only when an edit does; applyEdits skips a version already applied */
  v: string;
  lines: Record<string, LineEdit>;
  /** "scarves/Bandana": the price of one option of a line; "line" = the
   *  line's own price, for an option the code gives a price of its own */
  options: Record<string, { price?: number | null | "line" }>;
  /** "magnets/12" */
  items: Record<string, ItemEdit>;
  /** "magnets/36": an item added in the panel */
  added: Record<string, AddedItem>;
};

export const NO_EDITS: Edits = { v: "", lines: {}, options: {}, items: {}, added: {} };

/** the lines whose items are pictures in one roll of products.json, and the
 *  lines a new item can be added to (one picture is all their page needs) */
export const ADDABLE = new Set(["magnets", "bookmarks", "3d-stickers"]);

type Shot = Record<string, unknown> & { id: string };
const rolls = products as unknown as Record<string, Shot[]>;
const art = artworks as unknown as Shot[];

/** the roll of products.json that holds this line's items, if any */
export function rollOf(slug: string): string | null {
  if (slug === "scarves" || slug === "postcards" || slug === "stickers") return null;
  const cat = categories.find((c) => c.slug === slug);
  if (!cat || !ownItemWord[slug]) return null;
  const roll = ownItemMedia[slug] ?? cat.media;
  return rolls[roll] ? roll : null;
}

export type ItemRef = {
  id: string;
  /** what the panel calls it: "Magnet no. 12", "Armenia in Every Detail" */
  label: string;
  /** the key soldOut and itemPrices use: the item's id, a sticker sheet's name */
  key: string;
  /** the picture shown for it, where it has one of its own */
  picture: Pic | null;
  /** its picture can be replaced and its name changed */
  pictureEditable: boolean;
  nameEditable: boolean;
  added: boolean;
  /** off the shop's pages (a postcard's is in withheldArt instead) */
  hidden?: boolean;
};

const picOf = (s: Shot | undefined): Pic | null =>
  s && typeof s.src === "string"
    ? {
        src: s.src,
        thumb: (s.thumb as string) ?? s.src,
        w: Number(s.w) || 0,
        h: Number(s.h) || 0,
        avg: (s.avg as string) ?? "#888888",
        alpha: !!s.alpha,
        ...(s.thumbW ? { thumbW: Number(s.thumbW) } : {}),
      }
    : null;

/** Every item of a line as the shop shows it now (edits applied, hidden ones
 *  included, so the panel can show them again). */
export function itemsOf(slug: string): ItemRef[] {
  const names = itemNames[slug] ?? {};
  if (slug === "postcards") {
    const withheld = base?.withheld.postcards ?? withheldArt.postcards ?? [];
    return art
      .filter((a) => !withheld.includes(a.id))
      .map((a) => ({
        id: a.id,
        label: `Illustration no. ${a.id}`,
        key: a.id,
        picture: picOf(a),
        pictureEditable: false,
        nameEditable: false,
        added: false,
      }));
  }
  if (slug === "scarves") {
    return scarfDesigns.designs.map((d) => ({
      id: d.id,
      label: d.name,
      key: d.id,
      picture: picOf(rolls.scarves?.find((s) => s.id === d.shots[0])),
      pictureEditable: true,
      nameEditable: true,
      added: false,
    }));
  }
  if (slug === "stickers") {
    return stickerSheets.sheets.map((s) => ({
      id: s.id,
      label: s.name,
      // the sheet's name is its cart line's variant, so it cannot change
      key: s.name,
      picture: picOf(rolls.stickers?.find((p) => p.id === s.shots[0])),
      pictureEditable: true,
      nameEditable: false,
      added: false,
    }));
  }
  const roll = rollOf(slug);
  if (!roll) return [];
  return mergedRoll(roll).map((s) => ({
    id: s.id,
    label: names[s.id] ?? defaultName(slug, s.id),
    key: s.id,
    picture: picOf(s),
    pictureEditable: true,
    nameEditable: slug !== ETERNAL,
    added: !!current?.added[`${slug}/${s.id}`],
    hidden: !rolls[roll].includes(s),
  }));
}

const defaultName = (slug: string, id: string) => `${ownItemWord[slug] ?? "Item"} no. ${id}`;

/** the next free number in a line that takes new items: "36" after "35" */
export function nextItemId(slug: string): string {
  const roll = rollOf(slug);
  const ids = roll ? mergedRoll(roll).map((s) => Number(s.id)) : [];
  const n = Math.max(0, ...ids.filter(Number.isFinite)) + 1;
  return String(n).padStart(2, "0");
}

// ---- the code's own values, kept the first time edits are applied -----------

type Base = {
  lines: Record<string, { name: string; blurb: string; from: number | null; status: string; prices?: Record<string, number | null> }>;
  covers: Record<string, (typeof covers)[string]>;
  rolls: Record<string, Shot[]>;
  soldOut: Record<string, readonly string[]>;
  withheld: Record<string, readonly string[]>;
  scarfNames: Record<string, string>;
};

let base: Base | null = null;
let current: Edits | null = null;
/** the whole roll with edits, hidden items included (for the panel) */
let fullRolls: Record<string, Shot[]> = {};

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

function keepBase(): Base {
  return {
    lines: Object.fromEntries(
      categories.map((c) => [
        c.slug,
        { name: c.name, blurb: c.blurb, from: c.from, status: c.status, prices: c.variants?.prices && { ...c.variants.prices } },
      ]),
    ),
    covers: clone(covers),
    rolls: clone(rolls),
    soldOut: clone(soldOut),
    withheld: clone(withheldArt),
    scarfNames: Object.fromEntries(scarfDesigns.designs.map((d) => [d.id, d.name])),
  };
}

const mergedRoll = (roll: string): Shot[] => fullRolls[roll] ?? rolls[roll] ?? [];

/** a roll with its hidden items still in it. The order route and the cart
 *  must still know a hidden item's number: it is sold out (applyEdits), so
 *  the buyer is told so, instead of the line going on as an item with no
 *  number. */
export const wholeRoll = (roll: string): readonly { id: string }[] => mergedRoll(roll);

/** an address lib/server/media.ts gives a picture uploaded in the panel */
export const UPLOADED = /^\/uploads\/[0-9a-f]{32}(-sm)?\.(webp|jpg|png)$/;

const isPic = (p: unknown): p is Pic =>
  !!p &&
  typeof p === "object" &&
  typeof (p as Pic).src === "string" &&
  UPLOADED.test((p as Pic).src) &&
  typeof (p as Pic).thumb === "string" &&
  UPLOADED.test((p as Pic).thumb);

const isPrice = (p: unknown): p is number | null => p === null || (Number.isInteger(p) && (p as number) >= 0 && (p as number) <= 10_000_000);

/** a picture's fields over a shot, other views (a poster's wall, a bag worn)
 *  kept as they are */
function putPicture(shot: Shot, p: Pic) {
  shot.src = p.src;
  shot.thumb = p.thumb;
  shot.w = p.w;
  shot.h = p.h;
  shot.avg = p.avg;
  shot.alpha = p.alpha;
  if (p.thumbW) shot.thumbW = p.thumbW;
  else delete shot.thumbW;
  // a larger middle size of the old picture would show the old picture
  if ("md" in shot) shot.md = p.src;
}

/** Writes `edits` into the shop's objects. Safe to call on every render. */
export function applyEdits(edits: Edits | null | undefined) {
  const e = edits ?? NO_EDITS;
  if (current && current.v === e.v) return;
  base ??= keepBase();

  // 1. the code's values back
  for (const c of categories) {
    const b = base.lines[c.slug];
    if (!b) continue;
    c.name = b.name;
    c.blurb = b.blurb;
    c.from = b.from;
    (c as { status: string }).status = b.status;
    if (c.variants) {
      if (b.prices) c.variants.prices = { ...b.prices };
      else delete c.variants.prices;
    }
  }
  for (const k of Object.keys(covers)) if (!(k in base.covers)) delete covers[k];
  Object.assign(covers, clone(base.covers));
  for (const [roll, shots] of Object.entries(base.rolls)) rolls[roll].splice(0, rolls[roll].length, ...clone(shots));
  for (const k of Object.keys(soldOut)) delete soldOut[k];
  Object.assign(soldOut, clone(base.soldOut));
  for (const k of Object.keys(withheldArt)) delete withheldArt[k];
  Object.assign(withheldArt, clone(base.withheld));
  for (const d of scarfDesigns.designs) d.name = base.scarfNames[d.id] ?? d.name;
  for (const k of Object.keys(itemPrices)) delete itemPrices[k];
  for (const k of Object.keys(itemNames)) delete itemNames[k];

  // 2. lines
  for (const [slug, l] of Object.entries(e.lines)) {
    const c = categories.find((x) => x.slug === slug);
    const b = base.lines[slug];
    if (!c || !b) continue;
    if (typeof l.name === "string" && l.name.trim()) c.name = l.name;
    if (typeof l.blurb === "string" && l.blurb.trim()) c.blurb = l.blurb;
    if (l.price !== undefined && isPrice(l.price)) c.from = l.price;
    // only a line that is on sale in the code can be paused, and only that
    // line can open again: a "soon" line has no page to open
    if (b.status === "open" && (l.status === "open" || l.status === "soon")) (c as { status: string }).status = l.status;
    if (isPic(l.cover)) covers[slug] = { src: l.cover.src, thumb: l.cover.thumb, w: l.cover.w, h: l.cover.h, avg: l.cover.avg };
  }

  // 3. option prices
  for (const [key, o] of Object.entries(e.options)) {
    const cut = key.indexOf("/");
    const c = categories.find((x) => x.slug === key.slice(0, cut));
    const option = key.slice(cut + 1);
    if (!c?.variants || !c.variants.options.includes(option)) continue;
    if (o.price === "line") {
      const { [option]: _gone, ...rest } = c.variants.prices ?? {};
      c.variants.prices = rest;
    } else if (o.price !== undefined && isPrice(o.price)) {
      c.variants.prices = { ...(c.variants.prices ?? {}), [option]: o.price };
    }
  }

  // 4. added items, in their order, after the code's own
  const added = Object.entries(e.added)
    .filter(([, a]) => isPic(a?.picture))
    .sort(([, a], [, b]) => a.sort - b.sort);
  for (const [key, a] of added) {
    const [slug, id] = key.split("/");
    const roll = ADDABLE.has(slug) ? rollOf(slug) : null;
    if (!roll || !/^\d{2,4}$/.test(id) || rolls[roll].some((s) => s.id === id)) continue;
    const shot: Shot = { id };
    putPicture(shot, a.picture);
    rolls[roll].push(shot);
    if (typeof a.name === "string" && a.name.trim()) (itemNames[slug] ??= {})[id] = a.name;
  }

  // 5. items
  const hidden: Record<string, Set<string>> = {};
  const addTo = (rec: Record<string, readonly string[]>, slug: string, key: string) => {
    if (!rec[slug]?.includes(key)) rec[slug] = [...(rec[slug] ?? []), key];
  };
  for (const [k, it] of Object.entries(e.items)) {
    const cut = k.indexOf("/");
    const slug = k.slice(0, cut);
    const id = k.slice(cut + 1);
    const ref = refOf(slug, id);
    if (!ref) continue;
    if (typeof it.name === "string" && it.name.trim()) {
      if (slug === "scarves") {
        const d = scarfDesigns.designs.find((x) => x.id === id);
        if (d) d.name = it.name;
      } else if (rollOf(slug) && slug !== ETERNAL) (itemNames[slug] ??= {})[id] = it.name;
    }
    if (it.price !== undefined && isPrice(it.price)) (itemPrices[slug] ??= {})[ref.key] = it.price;
    if (isPic(it.picture) && ref.shot) putPicture(ref.shot, it.picture);
    // a hidden item cannot be ordered either: it is sold out as well
    if (it.soldOut === true || it.hidden === true) addTo(soldOut, slug, ref.key);
    if (it.hidden === true) {
      if (slug === "postcards") addTo(withheldArt, slug, id);
      else (hidden[slug] ??= new Set()).add(id);
    }
  }

  // 6. hidden items leave their roll; the panel still sees them
  fullRolls = {};
  for (const [slug, ids] of Object.entries(hidden)) {
    const roll = rollOf(slug);
    if (!roll) continue;
    fullRolls[roll] = rolls[roll].slice();
    rolls[roll].splice(0, rolls[roll].length, ...rolls[roll].filter((s) => !ids.has(s.id)));
  }

  current = e;
}

/** where an item lives: its soldOut/itemPrices key and its picture's shot */
function refOf(slug: string, id: string): { key: string; shot: Shot | null } | null {
  if (slug === "postcards") return art.some((a) => a.id === id) ? { key: id, shot: null } : null;
  if (slug === "scarves") {
    const d = scarfDesigns.designs.find((x) => x.id === id);
    return d ? { key: id, shot: rolls.scarves?.find((s) => s.id === d.shots[0]) ?? null } : null;
  }
  if (slug === "stickers") {
    const s = stickerSheets.sheets.find((x) => x.id === id);
    return s ? { key: s.name, shot: rolls.stickers?.find((p) => p.id === s.shots[0]) ?? null } : null;
  }
  const roll = rollOf(slug);
  const shot = roll ? rolls[roll].find((s) => s.id === id) : undefined;
  return shot ? { key: id, shot } : null;
}

/** the code's own values of a line, before any edit (for the panel) */
export function originalLine(slug: string) {
  base ??= keepBase();
  return base.lines[slug] ?? null;
}

/** the name the code gives an item: "Magnet no. 12", a scarf design's own */
export function originalItemName(slug: string, id: string): string {
  base ??= keepBase();
  if (slug === "scarves") return base.scarfNames[id] ?? id;
  return defaultName(slug, id);
}
