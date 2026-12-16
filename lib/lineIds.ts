import artworks from "./artworks.json";
import { wholeRoll } from "./catalogue";
import { categories, ownItemMedia, ownItemWord, scarfDesigns } from "./content";

// WHICH ITEM IDS A LINE CAN NAME — one copy, read by /api/order (which
// un-names any other id before the order goes) and by the cart page (which
// does the same to the stored cart first, lib/cart.ts unname), so the line
// the buyer sees is the line Arpine's mail names (review O7, L1-cart-order#2,
// 2026-11-13: a stored «Bookmark no. 28» showed in the cart with another
// design's picture while the mail said only «Bookmarks»). Split from
// lib/lineRules.ts because it needs the item rolls: the cart page and the
// order route import these two JSON files anyway; the cart badge on every
// other page must not.

type Shot = { id: string };
const artIds = new Set((artworks as unknown as Shot[]).map((a) => a.id));

/** The ids an OWN-ITEM line (ownItemWord) may name — its own roll, never the
 *  57 illustrations: the scarves' three designs, the four tote bags
 *  (ownItemMedia), the magnets', keychains' and 3D stickers' photographs.
 *  Read on each call, not once: the admin panel adds and hides items
 *  (lib/catalogue.ts); a hidden item still counts, it is sold out. */
function ownIds(slug: string): Set<string> | undefined {
  const c = categories.find((x) => x.slug === slug);
  if (!c || !ownItemWord[slug]) return undefined;
  return new Set(
    slug === "scarves" ? scarfDesigns.designs.map((d) => d.id) : wholeRoll(ownItemMedia[slug] ?? c.media).map((s) => s.id),
  );
}

/** true when `art` names an item of this line: an own-item line's id in its
 *  own roll, any other line's id among the 57 illustrations */
export const nameable = (slug: string, art: string) =>
  ownItemWord[slug] ? !!ownIds(slug)?.has(art) : artIds.has(art);
