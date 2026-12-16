// ArpenArt — the shop and studio of Arpine Baroyan, illustrator, Armenia.
//
// Biography below is HERS, taken from her artist page; nothing in it is invented.
// Everything marked PLACEHOLDER is a commercial fact only she can supply —
// prices, shipping, contact — and is written so one edit here fixes the whole
// site. No placeholder is ever presented to a visitor as if it were confirmed.

import type { KeychainWall } from "@/types/keychain";

export const brand = {
  name: "ArpenArt",
  artist: "Arpine Baroyan",
  role: "Illustrator & graphic designer",
  place: "Yerevan, Armenia",
  tagline: "Armenia, drawn by hand",
  /** THE FOOTER'S TWO LINES (client, change.pdf p6, 2026-09-15) — verbatim.
   *  `tagline` stays for the metadata; the footer no longer prints it. */
  footer: {
    line: "Drawn in Armenia. Made to be remembered.",
    sub: "Original illustrations inspired by the places, people and stories of Armenia.",
  },
  // HER REAL ADDRESS (change.pdf p6 + p9, 2026-09-15). The placeholder
  // hello@arpenart.am is gone from every page that printed it.
  email: "arpenbaroyan@gmail.com",
  phone: "+374 00 00 00 00",
  // EMPTY UNTIL REAL — every consumer renders these conditionally
  social: [] as Array<{ label: string; href: string }>,
  year: "2026",
};

// ---------------------------------------------------------------------------
// ABOUT — her own words, from the biography she supplied
// ---------------------------------------------------------------------------
export const about = {
  kicker: "(About)",
  title: ["ARPINE", "BAROYAN"],
  lead:
    "Arpine is an artist and illustrator based in Armenia, whose creative journey began with a strong foundation in graphic design. Over the years, her artistic focus has evolved, embracing the world of illustration with a deep connection to both the natural world and the fantastical realms of her imagination.",
  body: [
    // THE LAST TWO SENTENCES ARE HER REWRITE (client, change 3.pdf p10,
    // 2026-10-01 — «Դարձնենք»), verbatim, her curly apostrophe included. They
    // replace «Arpine has had two solo exhibitions and is also a member of the
    // Artists' Union in Armenia.», which she struck through. (The old sentence
    // still stands once more, inside the Akn Eye story further down. That text
    // is HER OWN FILE — imgss/redesign-2026-10-01/drive/akn/story.txt — printed
    // on /stories as ordinary story copy, and her note was written on /about
    // only. So it stays verbatim until she says the story takes the new
    // sentence too: an open question for her, not ours to settle.)
    "Her journey into the visual arts started during her university years at the Armenian University of Architecture and Construction and TUMO, where she honed her skills in design techniques and developed a unique visual language. Arpine frequently participates in exhibitions and also organizes solo exhibitions. She is a member of the Artists’ Union of Armenia.",
    "Her diverse skill set includes not only illustration and character design but also graphic design and branding, allowing her to bring a unique perspective to every project she undertakes.",
    "Arpine is also the creative force behind her own growing brand, ArpenArt, where her vision continues to evolve, and her artistic voice resonates across various mediums.",
  ],
  // NO FACT LIST ANY MORE (client, change 3.pdf p10, 2026-10-01 — «Հանենք էս
  // սաղ», "take all of this out"): Based in / Studied at / Solo exhibitions /
  // Member of and the «Artist page» link under them left the page, and the
  // rows left this file with them — nothing else read them, and «Solo
  // exhibitions: Two» was the same count the biography just dropped.
  //
  // Her artist page — a real, verifiable link. It is no longer printed on
  // /about; it stays for the machines: the Person JSON-LD on the home page and
  // on /about cites it as `sameAs`.
  link: { href: "https://www.akneye.com/artists/arpine-baroyan" },
};

// ---------------------------------------------------------------------------
// PICTURES IN DEPTH (2026-12-01) — the interface's words for the scroll pieces
// on /about (PictureWithin) and /shop/postcards (PaperTheatre). NOT her words:
// plain labels written for the site, so they are for Arpine to read before
// the pieces go live. Her own sentences about each picture come from
// lib/artworks.json and are printed verbatim beside them.
// ---------------------------------------------------------------------------
export const pictureWithin = {
  kicker: "(Look closer)",
  title: "A picture inside a picture",
  /** what the two files themselves show: no. 08 hangs on the wall in no. 06 */
  lead: "On the café wall in illustration no. 06 hangs another of her pictures: no. 08.",
  cta: "See the postcards",
  /** ids in lib/artworks.json: the picture that holds the other, and the one held */
  outer: "06",
  inner: "08",
};
export const paperTheatre = {
  // The heading says only what is true on BOTH layers: a phone shows her flat
  // picture, and the product is a flat card. («One postcard, in layers» read
  // as a layered card to a reviewer.) The kicker is «(Illustration no. 05)»,
  // built from `art` below.
  title: "A closer look",
  cta: "Choose this postcard",
  /** id in lib/artworks.json — its seven cut sheets are public/art/depth/05-*.webp */
  art: "05",
};

// ---------------------------------------------------------------------------
// SHOP — categories map onto the mockup folders processed into /public/products
// ---------------------------------------------------------------------------
export type Category = {
  slug: string;
  name: string;
  blurb: string;
  /** key in lib/products.json */
  media: string;
  /** Price in Armenian dram.
   *
   *  REAL, confirmed by Arpine: postcards 1,000 (2026-08-12, re-confirmed
   *  2026-08-24 and again on her 2026-09-21 price list), 3D stickers 500
   *  (2026-08-22, re-confirmed 2026-09-21), scarves 8,000 and totes 8,000
   *  (2026-08-24). HER 2026-09-21 PRICE LIST (change.pdf p9, «these are the
   *  correct prices — wherever a section shows one, let it be right») MOVED
   *  three lines: sticker sheets 1,600 → 1,800, keychains 1,000 → 1,500,
   *  magnets 1,600 → 1,500. The same list names five lines the shop does
   *  not carry yet — see `priceList` below.
   *
   *  STILL A PLACEHOLDER, waiting on her figure: hoodies (T-Shirts, behind
   *  "Available soon", so it is never shown or charged). Every one she has
   *  corrected so far moved by a lot and in both directions — scarves down
   *  from 14,000, sticker sheets up from 600 — which is the standing argument
   *  for never inventing one that merely looks right.
   *
   *  NULL (change 5, 2026-11) = the line is on sale but its price is not on
   *  the site yet: Arpine names it when she replies to the order. Such a line
   *  reads `priceTbc` («Price confirmed by Arpine») wherever a price would
   *  stand, and it is never counted in a total — in the browser (lib/cart.ts
   *  unitOf) or in /api/order. The same rule as a `variants.prices` null.
   *
   *  The cart and the order endpoint both read this field, and the endpoint
   *  re-prices from it so the browser can never name a price of its own. */
  from: number | null;
  status: "open" | "soon";
  /** WHERE THE LINE'S PAGE IS, when it is not /shop/<slug> (change 5,
   *  2026-11). Set only on a COLLECTION: one name gathering several kinds of
   *  piece (Armenia Eternal — cards, scarves, a runner) on a page of its own.
   *  A collection is not a line, so the sentences that list the lines leave
   *  it out (lib/seo.ts openLines), and /shop/[slug] builds no page for it.
   *  Every link to a line goes through `hrefOf`, never a typed /shop/ path. */
  href?: string;
  /** Artwork ids to tile on the card while the line is unphotographed. The
   *  designs are finished even when the garment shoot is not, so this shows
   *  real work instead of an empty box. Delete once photographs land. */
  swatch?: string[];
  /** The one buyer choice besides the illustration — a garment size, a card
   *  format. Only present where the existing copy already supports the split;
   *  a category without one simply renders no picker.
   *
   *  `prices` (2026-10-31): option label → unit price in dram, for an option
   *  that does not cost `from`. No entry = `from`. An entry of `null` = the
   *  price is not on the site yet and Arpine confirms it by reply: such a
   *  line is never counted in any total, in the browser (lib/cart.ts
   *  unitOf) or in /api/order, and reads "Price confirmed by Arpine". */
  /*  `ask: false` (change 6.pdf p11, 2026-12-14): the buyer is not shown the
   *  choice; every line goes in as the FIRST option. The options stay listed
   *  so a cart saved with another one before still reads as a valid line. */
  variants?: { label: string; options: string[]; prices?: Record<string, number | null>; ask?: false };
  // NO `spec` ROWS SINCE 2026-10-12 (client, change 4.pdf p3–p11). Each line
  // carried PAPER / SIZE / MATERIAL / FINISH rows plus three shared process
  // rows, and CategoryView rendered them as the MADE BY / … / PRICES panel
  // under the buy button and under every bespoke page's ordering steps. She
  // circled that panel on all seven shop pages, the postcards' included (p4:
  // «փոստքարտերի էջից սա հանենք»), so the panel, its CSS and these rows left
  // together — a field nothing renders would only start to drift. The
  // returns wording those rows carried left with them: /terms has none yet
  // (readiness audit 2026-10-31, #10) — the policy is Arpine's to give.
};

/** CATEGORIES WHOSE CART `art` ID NAMES THE CATEGORY'S OWN ITEM, not one of
 *  the 57 illustrations. `art` began life as "which illustration goes on the
 *  postcard/cup/tote", always an artworks.json id — then the 3D stickers, the
 *  keychains and the magnets arrived as FIXED items with their own numbering,
 *  and stored their own ids in the same field. The ids collide: magnet "05"
 *  and illustration "05" are different pictures. Anywhere that renders a cart
 *  line must check here first (found 2026-08-31, when the cart showed a buyer
 *  illustration no. 05 for magnet no. 05 and the order email asked Arpine for
 *  "(illustration 5)" — the wrong product to make). Value = the word that
 *  labels one item of the line. */
export const ownItemWord: Record<string, string> = {
  "3d-stickers": "3D sticker",
  keychains: "Keychain",
  magnets: "Magnet",
  // three fixed designs since 2026-09-15 (scarfDesigns below) — the cart's
  // `art` is the design number, not one of the 57 illustrations
  scarves: "Scarf",
  // FOUR FIXED BAGS since 2026-10-01 (client, change 3.pdf p4 + p5: the
  // choose-an-illustration panel came off /shop/totes — «վերևում … դրանք
  // հերիք են», the four above are enough — and each bag is bought from its
  // own window). The cart's `art` is now the BAG number, 01–04, as the cards
  // name them; before this it was one of the 57 illustrations.
  totes: "Tote bag",
  // change 6 (p14): the cart's `art` is the design / picture number
  hoodies: "T-shirt",
  puzzles: "Puzzle",
  // TWENTY-FIVE FIXED DESIGNS since 2026-11-04 (change 5.pdf p4; her 27
  // fronts less the re-exported twins -15 and -24, 2026-11-12) — the cart's
  // `art` is the bookmark number, 01–25 in her file order (her file -02 is
  // no. 01; scripts/bookmarks.mjs keeps her number as `her`, and her order
  // mail prints it: «bookmark no. 14 · file 16»)
  bookmarks: "Bookmark",
  // FOUR FIXED POSTERS since 2026-11-04 (change 5.pdf p5) — the cart's `art`
  // is the poster number, 01–04, her flat files' own (Untitled-3-01…04);
  // scripts/posters.mjs keeps each file name as `her`
  posters: "Poster",
  // THE ARMENIA ETERNAL COLLECTION since 2026-11-04 (change 5.pdf p9 + p10)
  // — the cart's `art` is the piece id (sq01 … ru02, scripts/eternal.mjs),
  // which names its kind; the words for one piece come from `eternalKinds`
  // through `itemWords` («Square postcard no. 03»), so this word itself is
  // never shown — it is what makes /api/order check the id against the
  // `eternal` roll.
  "armenia-eternal": "Piece",
};

/** THE ARMENIA ETERNAL COLLECTION'S SLUG — the one place it is spelled for
 *  code that treats the collection's pieces differently from other lines. */
export const ETERNAL = "armenia-eternal";

/** THE KINDS OF ARMENIA ETERNAL PIECE (change 5.pdf p9: her four folders —
 *  postcards 1, postcards 2, Runner, Scarves), keyed by the piece id's
 *  prefix. `one` is the cart's word for one piece and the line's `variant`
 *  (categories → armenia-eternal → variants.options is read from here); `many`
 *  heads the piece's group on the page. Interface words in the site's voice:
 *  «square» and «A6» say which of her two postcard folders (92 × 92 mm, A6 —
 *  her file names), and «Table runner» names what her Runner folder holds
 *  (her table photograph, 5.jpg), which her text does not mention. */
export const eternalKinds = {
  sq: { one: "Square postcard", many: "Square postcards" },
  a6: { one: "A6 postcard", many: "A6 postcards" },
  sc: { one: "Scarf", many: "Scarves" },
  ru: { one: "Table runner", many: "Table runner" },
} as const;
export type EternalKind = keyof typeof eternalKinds;

/** an Armenia Eternal piece id read back: «sq03» → the square postcard
 *  no. 03. Null for anything that is not an id of that shape. */
export function eternalPiece(id: string): { key: EternalKind; kind: string; no: string } | null {
  const m = /^(sq|a6|sc|ru)(\d{2})$/.exec(id);
  if (!m) return null;
  const key = m[1] as EternalKind;
  return { key, kind: eternalKinds[key].one, no: m[2] };
}

/** THE RULE FOR AN ARMENIA ETERNAL CART LINE, the same in the browser
 *  (lib/cart.ts parse) and in /api/order: it carries its kind, and a piece id
 *  it names is of that kind. Anything else names no product. */
export const eternalLineOk = (art: string | null | undefined, variant: string | null | undefined) =>
  !!variant && (!art || eternalPiece(art)?.kind === variant);

/** THE WORDS FOR ONE ITEM OF A LINE — «Bookmark no. 05», «Illustration
 *  no. 12» — or, for an Armenia Eternal piece, its kind: «Square postcard
 *  no. 03». The cart, its labels and the order mail all name an item this
 *  way. */
export function itemWords(cat: string, art: string): string {
  const own = itemNames[cat]?.[art];
  if (own) return own;
  if (cat === ETERNAL) {
    const p = eternalPiece(art);
    if (p) return `${p.kind} no. ${p.no}`;
  }
  return `${ownItemWord[cat] ?? "Illustration"} no. ${art}`;
}

/** WHERE AN OWN-ITEM LINE'S PICTURES LIVE, when that is not the category's
 *  `media` roll. The cart finds a fixed item's thumbnail by its id in
 *  products.json[media] — right for magnets and keychains, whose roll IS the
 *  items. The totes' roll is the nine lookbook photographs (ids 01–09, none
 *  of them tied to a bag number), while the four bags are `toteBags`: without
 *  this, "Tote bag no. 02" in the cart wore lookbook photograph 02. */
export const ownItemMedia: Record<string, string> = {
  totes: "toteBags",
  // the tile keeps its old «apparel» picture; the designs are their own roll
  hoodies: "tshirts",
  // The scarves have the same trap — twelve photographs in the roll, a DESIGN
  // number in the line — but no entry here: the cart reaches a design's flat
  // print through `scarfDesigns.designs[].shots[0]` in that same roll
  // (CartView's thumbOf), so the manifest holds each print once. A copy of
  // the three rows under a key of their own was the first fix (2026-10-01)
  // and would have drifted the next time a print was regenerated (reviewer).
};

/** ILLUSTRATIONS A LINE DOES NOT SELL, keyed by category slug (client,
 *  «change 3.pdf» p2, 2026-10-01: «հանում ենք էս տեսակ բացիկը» on no. 25, the
 *  girl dreaming under the stars — «ԵՐԱԶԵԼՈՎ» — and «սա էլ» on no. 23, the two
 *  fish kissing on the waves). Her note is on the POSTCARD picker and says
 *  "this kind of postcard", so the two leave the postcard catalogue only: the
 *  pictures stay in the series itself (the home cloud and its puzzle), which
 *  is why this is a list beside artworks.json and not
 *  two deleted rows in it. ONE list, read by everything that offers a
 *  postcard: the picker in CategoryView, the hero's deck on /shop/postcards
 *  and the cloud's own "Add to cart". (Both are among the three pictures that
 *  never came with print scans — 23, 25, 34 — i.e. they were never
 *  postcards she printed.) */
export const withheldArt: Record<string, readonly string[]> = {
  postcards: ["23", "25"],
};

/** SOLD OUT (readiness #25, 2026-11-01) — one-off pieces that are gone: a
 *  print, the last scarf of a design, a keychain no longer made. Keyed by
 *  category slug; each entry names what a cart line carries — its item id
 *  (`art`: an illustration id such as "05", or the line's own item number
 *  for the categories in `ownItemWord`) or a variant label exactly as the
 *  picker shows it ("Sheet 03", "M"). E.g. `keychains: ["03"]`.
 *
 *  EMPTY until Arpine names a sold-out piece — never guess one. Unlike
 *  `withheldArt` (a picture the line never sold), a sold-out piece WAS on
 *  sale and may sit in a saved cart, so it is never dropped silently:
 *  the Add buttons read "Sold out" and do nothing, lib/cart.ts add()
 *  refuses it, the cart flags the line, leaves it out of the total and asks
 *  for it to be removed before sending, and /api/order refuses an order
 *  that still holds one. A whole line that stops selling is `status`. */
export const soldOut: Record<string, readonly string[]> = {};

/** NAMES AND PRICES OF SINGLE ITEMS, set in the admin panel (lib/catalogue.ts
 *  fills them; the code has none). A name replaces «Magnet no. 12»; a price
 *  replaces the option's and the line's for that one item, null meaning
 *  "Price in Arpine's reply". Keyed by line, then by the item's id (a sticker
 *  sheet's by its name, which is its cart variant). */
export const itemNames: Record<string, Record<string, string>> = {};
export const itemPrices: Record<string, Record<string, number | null>> = {};

/** ONE ITEM'S PRICE, the same in the browser (lib/cart.ts unitOf) and in
 *  /api/order: the item's own price, else its option's, else its line's. null
 *  = not on the site: Arpine names it in her reply, and no total counts it. */
export function priceFor(slug: string, art?: string | null, variant?: string | null): number | null {
  const cat = categories.find((c) => c.slug === slug);
  if (!cat) return null;
  const own = itemPrices[slug];
  if (own) {
    if (art && Object.prototype.hasOwnProperty.call(own, art)) return own[art] ?? null;
    if (variant && Object.prototype.hasOwnProperty.call(own, variant)) return own[variant] ?? null;
  }
  const prices = cat.variants?.prices;
  if (variant && prices && Object.prototype.hasOwnProperty.call(prices, variant)) return prices[variant] ?? null;
  return cat.from;
}

/** true when this cart line (category + item id and/or variant) is sold out */
export function isSoldOut(cat: string, art?: string, variant?: string): boolean {
  const list = soldOut[cat];
  if (!list || list.length === 0) return false;
  return (!!art && list.includes(art)) || (!!variant && list.includes(variant));
}

export const categories: Category[] = [
  {
    slug: "postcards",
    name: "Postcards",
    // EVERY BLURB BELOW IS HERS, verbatim (client, change.pdf p5, 2026-09-21:
    // «let's change these texts underneath») — the line after the dash in
    // "Postcards — A little piece of Armenia to send."
    blurb: "A little piece of Armenia to send.",
    media: "postcards",
    // Arpine's real price, 2026-08-12, RE-CONFIRMED 2026-08-24: every card
    // is 1,000 dram. Unchanged — it was right the first time.
    from: 1000,
    status: "open",
    // "Sold singly or as a set" is already the blurb's promise — the picker
    // only lets the buyer say which of the two they meant.
    // THE SET HAS NO PRICE ON THE SITE (readiness audit 2026-10-31, #7): it
    // was charged `from`, 1,000 — the price of ONE card. Its real price and
    // card count are Arpine's to give, so until she does it is `null`: never
    // in a total, "Price confirmed by Arpine" on the line. Put her number
    // in place of the null and both totals follow.
    // THE FORMAT CHOICE IS GONE from the page (client, change 6.pdf p11,
    // 2026-12-14: «հանում ենք» over «Format — Single card / Full series
    // set»): `ask: false`, so every postcard goes in as a single card.
    variants: { label: "Format", options: ["Single card", "Full series set"], prices: { "Full series set": null }, ask: false },
  },
  {
    slug: "scarves",
    name: "Scarves",
    blurb: "Stories of Armenia, woven in color.",
    media: "scarves",
    // ARPINE'S REAL PRICE, 2026-08-24 — it replaces a 14,000 placeholder,
    // which was nearly twice what she actually charges.
    from: 8000,
    status: "open",
    // the blurb already names the two cuts; the picker repeats them, no more
    variants: { label: "Style", options: ["Silk square", "Bandana"] },
  },
  {
    slug: "hoodies",
    // RENAMED (client, change.pdf p8, 2026-09-15): the tile reads "T-Shirts".
    // The slug stays — it is a URL and a cart key, and the page is behind
    // "Available soon" for now anyway.
    name: "T-Shirts",
    blurb: "Wear your favorite Armenian story.",
    media: "apparel",
    // NO PRICE OF HERS YET. The 18,000 that stood here came with the first
    // template (2026-08-11), never from Arpine — and with the page open it
    // would have been shown and charged. Null until she names it: the page
    // and the cart read «Price confirmed by Arpine».
    from: null,
    // OPEN SINCE CHANGE 6 (p14, 2026-12-14: «նոր էջ ունենք, մայկաներ» + her
    // Drive folder): 24 designs, a flat and a worn photograph each, sold
    // from the window each card opens (ToteGallery with `tshirtWords`).
    // NO SIZE PICKER: S–XL came with the template too, and which sizes she
    // prints is hers to say — the window tells the buyer she confirms it.
    status: "open",
  },
  {
    // PUZZLES, BACK (change 6.pdf p14, 2026-12-14: «փազլներ» + her Drive
    // folder, «80 հատանոց են» — they are 80 pieces). Six pictures, sold
    // from the window each card opens; the line that left on 2026-11-04
    // had a template price (8,500) and no pictures of hers.
    slug: "puzzles",
    name: "Puzzles",
    blurb: "80-piece puzzles of her illustrations.",
    media: "puzzles",
    from: null,
    status: "open",
  },
  {
    // BOOKMARKS (client, change 5.pdf p4, 2026-11-04: «New Page / BookMarks»),
    // at her p3 slot, the first of the three new lines after T-Shirts.
    // Twenty-five fixed designs and one shared back, sold one by one from
    // /shop/bookmarks (components/BookmarkShelf.tsx); the cart's `art` is the
    // bookmark's number (ownItemWord below).
    slug: "bookmarks",
    name: "Bookmarks",
    // HER WORDS, her whole p4 sentence verbatim (review O6 / L2-fidelity#4,
    // 2026-11-12: a cut-down «…Armenia.» passed her clause off as her line).
    // It fits the tile: 3 lines inside the strip panel's 5em, 2–4 in the
    // grids, nothing clipped (imgss/change5-2026-11-04/review/fix3-o6/
    // tiles.mjs). She has not said
    // which line goes under the tile; this is the default until she does (it
    // is also the page's meta description).
    blurb: "Illustrated bookmarks inspired by Armenia, made to bring a little color and a piece of home to every reading moment.",
    media: "bookmark",
    // HER PRICE, from her own 2026-09-21 list (change.pdf p9, «էջանշան
    // 500»), where it waited in `priceList` until the line arrived. Not
    // re-confirmed since; Arpine is asked to confirm it.
    from: 500,
    status: "open",
  },
  {
    // ARMENIA ETERNAL (client, change 5.pdf p9 + p10, 2026-11-04: «շատ
    // կարևոր ա, որ էս բաժինը սիրուն սարքենք» — it is very important that
    // this section is beautiful). At her p3 slot, between Bookmarks and
    // Posters, where she wrote «Armenia Eternal ?» with «I don't know if it
    // should be here too, maybe it is completely separate». So BOTH, by
    // default: a COLLECTION with a page of its own at /armenia-eternal
    // (`href`), reached from this tile in the strip, the nav's menu and the
    // home ring — every link through hrefOf. /shop/armenia-eternal answers a
    // 308 to it (next.config.mjs RETIRED).
    // One own-item cart line for every piece (ownItemWord below): `art` is
    // the piece id (sq01–sq07, a601–a604, sc01–sc04, ru01–ru02, written by
    // scripts/eternal.mjs) and `variant` its kind, set by the page — never
    // chosen by the buyer. /api/order checks the two agree.
    slug: "armenia-eternal",
    name: "Armenia Eternal",
    // HER SUBTITLE, verbatim (p10, the line under «ARMENIA ETERNAL»). Also
    // the page's meta description.
    blurb: "Inspired by the timeless beauty of Armenian manuscripts.",
    media: "eternal",
    // NO PRICE YET, for any kind: «Price confirmed by Arpine», out of every
    // total. When she prices a kind, put her number in its `prices` entry.
    from: null,
    status: "open",
    href: "/armenia-eternal",
    // the four kinds (`eternalKinds` above), each priced on its own — an
    // option's entry here is its price in dram, null = Arpine confirms it
    variants: {
      label: "Piece",
      options: Object.values(eternalKinds).map((k) => k.one),
      prices: { "Square postcard": null, "A6 postcard": null, Scarf: null, "Table runner": null },
    },
  },
  {
    // POSTERS (client, change 5.pdf p5, 2026-11-04: «New Page / posters»), at
    // her p3 slot — the third of the new lines; Armenia Eternal goes between
    // the bookmarks and this one. Four fixed posters sold one by one from
    // /shop/posters (components/PosterGallery.tsx); the cart's `art` is the
    // poster's number, her flat file's own (ownItemWord below).
    slug: "posters",
    name: "Posters",
    // HER WORDS, her whole p5 sentence verbatim — the bookmarks' treatment
    // (review O6 / L2-fidelity#4, 2026-11-12). She has not said which line
    // goes under the tile; this is the default until she does (it is also
    // the page's meta description).
    blurb: "Illustrated stories of Armenia, made to bring color, character and a little inspiration to your space.",
    media: "poster",
    // HER PRICE, 3,500 dram (client, change 6.pdf p19, 2026-12-14: «3500
    // amd» written over «Price in Arpine's reply»). Until then it was null
    // («Price confirmed by Arpine»); the page, the cart and /api/order all
    // read this one number. Still no size, paper or frame from her.
    from: 3500,
    status: "open",
  },
  // CUPS, PLATES AND PUZZLES REMOVED (client, change 5.pdf p3, 2026-11-04:
  // «հանենք սրանք, փոխարենը նոր բաժիններ անենք» — let's remove these and
  // make new sections in their place — the three crossed out on the strip).
  // They were "Available soon" lines with no page of their own; their
  // addresses answer a 307 to /shop (RETIRED in next.config.mjs), a cart
  // line saved for one is dropped (lib/cart.ts parse), and the mug and the
  // puzzle left the globe with them. THE ORDER BELOW IS HER p3 STRIP, read
  // left to right: Postcards, Scarves, T-Shirts, Bookmarks, Armenia Eternal,
  // Posters, Stickers, 3D stickers, Keychains, Magnets, Tote bags. The strip,
  // the nav's menu and the home ring all follow this array, so a new line
  // goes in at its slot here and nowhere else.
  {
    slug: "stickers",
    name: "Stickers",
    // SHEETS ONLY (2026-08-19). The line used to also offer a single die-cut
    // of any one of the 57 illustrations, chosen from the picker — that path
    // is gone, so the blurb cannot keep promising it. What she actually
    // delivered is six fixed sheets; the page sells those.
    blurb: "Little illustrations, ready to travel.",
    media: "stickers",
    // ARPINE'S REAL PRICE: 1,600 dram a sheet on 2026-08-24, 1,800 on her
    // 2026-09-21 list («ստիկեր 1800»). Every sheet is the same size and
    // count, so one number covers all six, which is also what keeps
    // /api/order able to re-price a sheet from its own copy of this table.
    from: 1800,
    status: "open",
  },
  {
    slug: "3d-stickers",
    name: "3D stickers",
    blurb: "Bring Armenian stories to life.",
    media: "sticker3d",
    // ARPINE'S REAL PRICE, 2026-08-22, re-confirmed 2026-09-21: 500 dram
    // each. It is LOWER than the guess it replaced (900), which is the whole
    // argument for never inventing one: a plausible number would have
    // overcharged for a week.
    from: 500,
    status: "open",
  },
  {
    slug: "keychains",
    name: "Keychains",
    blurb: "Carry a little Armenia with you.",
    media: "keychain",
    // ARPINE'S REAL PRICE: 1,000 dram on 2026-08-31 (the text file with the
    // twenty-four photographs), 1,500 on her 2026-09-21 list («կախազարդ
    // 1500»). The keychain section reads THIS number — nothing there is
    // typed by hand any more.
    from: 1500,
    status: "open",
  },
  {
    slug: "magnets",
    name: "Magnets",
    blurb: "Keep a little Armenia close.",
    media: "magnet",
    // ARPINE'S REAL PRICE: 1,600 dram on 2026-08-31 ("price 1600"), 1,500 on
    // her 2026-09-21 list («մագնիս 1500»).
    from: 1500,
    status: "open",
  },
  {
    slug: "totes",
    name: "Tote bags",
    blurb: "Carry your favorite Armenian stories.",
    media: "totes",
    // ARPINE'S REAL PRICE, 2026-08-24 (it replaces a 6,500 placeholder) —
    // and said again on 2026-10-01 (change 3.pdf p4: «կարանք գին գրենք՝ 8000
    // դրամ»), which is when it went back ON the page: the gallery's head and
    // each bag's window both read this number.
    from: 8000,
    // OPEN AGAIN (client, change.pdf p7, 2026-09-21: «you had the tote bag
    // made, for the 4 designs, with their pictures — bring that back»). It
    // was hidden for six days on her 2026-09-15 note. SINCE 2026-10-01 the
    // page is the four bags and nothing else to choose from (change 3.pdf
    // p5): the choose-an-illustration panel that used to sit under them is
    // gone from this line, and a bag is bought from the window its card opens.
    status: "open",
  },
  // SKIRTS REMOVED 2026-08-24 (client: "remove skirts section in shop"). It was
  // the only `status: "soon"` line — a card promising a garment that has never
  // been photographed, standing in with a swatch of the artworks. Its whole
  // apparatus goes with it: it was also the only user of `Category.swatch` and
  // of CatFig's substitution branch, both of which stay in the code because
  // they are the honest answer to "a line whose designs are done and whose
  // photographs are not", and the next line to arrive will need them again.
  // To bring it back: restore this entry. Nothing else was skirts-specific.
];

/** THE ADDRESS OF A LINE'S PAGE — the one place it is spelled (change 5,
 *  2026-11). /shop/<slug>, unless the entry names its own `href` (a
 *  collection with a page outside the shop). The strip, the nav's menu, the
 *  home ring and grid, the globe, the sitemap, the order mail and the smoke
 *  test all link through this, so a line that moves moves everywhere. */
export const hrefOf = (cat: Pick<Category, "slug" | "href">) => cat.href ?? `/shop/${cat.slug}`;

/** true for a COLLECTION (see `Category.href`): not one line but several
 *  kinds of piece under one name */
export const isCollection = (cat: Pick<Category, "href">) => cat.href !== undefined;

/** THE WORDS FOR A PRICE THE SITE DOES NOT KNOW (2026-10-31) — a line whose
 *  `from`, or whose variant's price, is null. One copy (change 5, 2026-11),
 *  so the cart, the order mail and every page that sells such a line print
 *  the same words. */
/** «PRICE IN ARPINE'S REPLY» (look review, 2026-11-21). It said «Price
 *  confirmed by Arpine», which reads as if a price had already been set —
 *  yet no figure appears anywhere (posters, Armenia Eternal). Re-worded from
 *  the site's own promise (`honestLine` below) so it cannot read as done.
 *  Interface words, not hers; she has not seen this wording. */
export const priceTbc = "Price in Arpine's reply";
/** the same words mid-sentence: "2 x Postcards [Full series set] — price
 *  in Arpine's reply" (the order mail, the cart's copied text) */
export const priceTbcMid = priceTbc.charAt(0).toLowerCase() + priceTbc.slice(1);
/** THE ONE SENTENCE THAT TAKES THE RISK AWAY, said once under the price on
 *  every line page since the look review (2026-11-21) — it was the bookmarks
 *  head's alone. Both halves are the ordering steps' own promise
 *  (`ordering`), shortened; she has not seen this wording. Postcards are
 *  left without it: whether that page gets it is her call. */
export const honestLine = "Nothing is charged on this site. Arpine replies herself with the final total.";

// Every entry here is a PAGE. "Gallery" was removed (client 2026-08-06): it
// was the one anchor among them, `/#gallery`, pointing part-way down the home
// page's scroll story — so it behaved unlike its neighbours and, pressed from
// another route, dropped you mid-story with the sections above it unread. The
// gallery section itself is untouched; it is still on the home page, still
// named by the section rail, and now reached the way the rest of that page is,
// by scrolling.
export const nav = [
  { label: "Shop", href: "/shop" },
  { label: "Find in store", href: "/find-in-store" },
  // NEW (client, change.pdf p12, 2026-09-21: «we are adding a new section
  // … a place in this row», circling the bar)
  { label: "Stories", href: "/stories" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

/** HER PRICE LIST, 2026-09-21 (change.pdf p9), for the lines the shop does
 *  not carry yet — the ones she underlined in red with «I will send the
 *  materials soon». The globe already shows three of these (her Drive set
 *  includes the bracelets, the brooches and the beaded pendant), and reads
 *  their prices from here; when a line arrives it becomes a `categories`
 *  entry and leaves this table — as the bookmarks did (change 5.pdf p4,
 *  2026-11-04: her 500 ֏ moved to their entry). */
export const priceList: Record<string, { name: string; hy: string; from: number }> = {
  brooches: { name: "Stone brooches", hy: "Քարե բրոշ", from: 2500 },
  bracelets: { name: "Wooden bracelets", hy: "Թևնոց", from: 2000 },
  notebooks: { name: "Notebooks", hy: "Նոթատետր", from: 2500 },
  pendants: { name: "Beaded pendants", hy: "Հուլունքով կախազարդ", from: 4000 },
};

/** THE GLOBE'S SEVENTEEN (client, change.pdf p3, 2026-09-21: «the pictures
 *  are far too many — put ONLY the pictures of this folder, remove the
 *  rest»). One card per file in her Drive folder, in her order; the files
 *  are in lib/globe.json (sizes and colours read off them, never typed).
 *  A card names the line it shows: a `slug` for a line the shop carries
 *  (open or Available Soon), or a `list` key for one that exists only on
 *  her price list so far. 17 + 9 (2026-10-12) − 2 (2026-11-04) = 24 cards. */
export const globe: { id: string; slug?: string; list?: keyof typeof priceList }[] = [
  { id: "01", slug: "magnets" },
  { id: "02", slug: "magnets" },
  { id: "03", slug: "keychains" },
  { id: "04", slug: "scarves" },
  // 05 (a mug) and 15 (a jigsaw) LEFT WITH THEIR LINES (change 5.pdf p3,
  // 2026-11-04: cups and puzzles came off the shop). Removed here on
  // purpose, not left for Gallery.tsx to drop because their slug is gone:
  // the globe is 24 cards and says so. Their pictures are deleted too.
  { id: "06", slug: "keychains" },
  { id: "07", list: "bracelets" },
  { id: "08", list: "brooches" },
  { id: "09", slug: "hoodies" },
  { id: "10", list: "pendants" },
  { id: "11", slug: "postcards" },
  { id: "12", slug: "hoodies" },
  { id: "13", slug: "stickers" },
  { id: "14", slug: "stickers" },
  { id: "16", slug: "keychains" },
  // THREE magnets, not one: 01 Tsitsernakaberd, 02 the café by the Opera,
  // 17 Republic Square. A whole-image comparison called 17 a duplicate of
  // 01 (the shared white card dominates the pixels); the magnets themselves
  // — the centre 30% — differ by 28–33/255. Compare the product, not the card.
  { id: "17", slug: "magnets" },
  // NINE MORE (client, change 4.pdf p2, 2026-10-12: «գլոբուսիկի մեջ նկարներ
  // ավելացնենք մի քանի հատ էլ, որ նոսր չլինի շատ» — add a few more so it is
  // not so sparse), her Drive folder «new add», in the brief's order; cut by
  // scratchpad/assets-1012-globe.cjs. Each line was checked against the
  // shop's own pictures before its slug was written: 18 = keychain-18's
  // «ԴԻԼԻՋԱՆ» monument, 19 = keychain-21's «Dilijan» house, 20 = magnet-28
  // (café by the Opera), 21 = magnet-29 (the woman and the wave), 22 and
  // 23 = sticker sheets stickers-04 and stickers-10, 24 and 25 = flat A6
  // postcards (the balloon over Ararat; the woman at the window café),
  // 26 = the white «More than a moment» T-shirt — the `hoodies` slug is the
  // line the shop calls T-Shirts.
  { id: "18", slug: "keychains" },
  { id: "19", slug: "keychains" },
  { id: "20", slug: "magnets" },
  { id: "21", slug: "magnets" },
  { id: "22", slug: "stickers" },
  { id: "23", slug: "stickers" },
  { id: "24", slug: "postcards" },
  { id: "25", slug: "postcards" },
  { id: "26", slug: "hoodies" },
];

/** THE RIBBON'S WORDS (client, change.pdf p2, 2026-09-15) — verbatim, her
 *  middle dots drawn by the ribbon's own ::after. It used to recite the
 *  tagline, the count of illustrations and the open lines. */
export const ribbon = ["WEAR IT", "STICK IT", "COLLECT IT", "GIFT IT", "CARRY ARMENIA WITH YOU"];

/** The small window a not-yet-open line opens INSTEAD of a page (client,
 *  change.pdf p8: «let a small window open on top and say Available Soon»).
 *  A notice, not a product claim. */
export const soon = {
  tile: "Available soon",
  title: "Available Soon",
  copy: "This line is being prepared and will open here soon.",
  close: "Close",
};

/** THE TILE COVERS (client drop, 2026-09-15 — change.pdf p8: «change the main
 *  pictures here»). Nine of the eleven lines came with one; stickers and 3D
 *  stickers keep their first photograph. Sizes and averages were read off the
 *  files by scratchpad/redesign-assets.cjs, never typed. (Cups, plates and
 *  puzzles took their three covers with them on 2026-11-04.) */
export const covers: Record<string, { src: string; thumb: string; w: number; h: number; avg: string }> = {
  hoodies: { src: "/products/tile-hoodies.webp", thumb: "/products/tile-hoodies-sm.webp", w: 1400, h: 933, avg: "#5f5e65" },
  scarves: { src: "/products/tile-scarves.webp", thumb: "/products/tile-scarves-sm.webp", w: 1400, h: 1400, avg: "#8a867e" },
  postcards: { src: "/products/tile-postcards.webp", thumb: "/products/tile-postcards-sm.webp", w: 977, h: 1400, avg: "#a38d7b" },
  totes: { src: "/products/tile-totes.webp", thumb: "/products/tile-totes-sm.webp", w: 1089, h: 1400, avg: "#636247" },
  keychains: { src: "/products/tile-keychains.webp", thumb: "/products/tile-keychains-sm.webp", w: 1145, h: 1374, avg: "#b29d8e" },
  magnets: { src: "/products/tile-magnets.webp", thumb: "/products/tile-magnets-sm.webp", w: 933, h: 1400, avg: "#bbb4ae" },
  // her styled photograph «cover/4.jpg» (change 5.pdf p4), read off the
  // written files by scripts/bookmarks.mjs
  bookmarks: { src: "/products/tile-bookmarks.webp", thumb: "/products/tile-bookmarks-sm.webp", w: 1312, h: 1199, avg: "#c2ab8d" },
  // her wall photograph of poster no. 04, «Yerevan» (change 5.pdf p5, her
  // mockup/1.jpg), read off the written files by scripts/posters.mjs
  posters: { src: "/products/tile-posters.webp", thumb: "/products/tile-posters-sm.webp", w: 1400, h: 934, avg: "#8f979a" },
  // her table photograph of the navy runner (change 5.pdf p9, her Runner
  // folder's 5.jpg) — the same two files the page's runner group shows, so
  // the tile costs no picture of its own; read off them by scripts/eternal.mjs
  "armenia-eternal": { src: "/products/ae-table.webp", thumb: "/products/ae-table-sm.webp", w: 1312, h: 1199, avg: "#8b776d" },
};

/** THE RING'S CUT-OUTS (change.pdf p5: «replace the t-shirt, the scarf, the
 *  postcard, the bag, the plate — the rest stay»; the plate left with its
 *  line on 2026-11-04). Her mockups are delivered as PNG cut-outs with their
 *  OWN alpha, and that alpha is used as-is: the first pass ran a near-white
 *  flood fill over them too, which ate every white region touching the
 *  transparent ground — the white postcard inside the envelope went, leaving
 *  its QR code and stamps floating (Vardan 2026-09-15: «change first
 *  envelope, it must be the second image»). */
export const ring: Record<string, { tex: string; w: number; h: number }> = {
  hoodies: { tex: "/products/ring-tshirt.webp", w: 645, h: 700 },
  scarves: { tex: "/products/ring-scarf.webp", w: 700, h: 539 },
  postcards: { tex: "/products/ring-postcard.webp", w: 700, h: 602 },
  totes: { tex: "/products/ring-tote.webp", w: 419, h: 700 },
  // A CROP of the tile's photograph (both bookmarks, the cover's full
  // height), h/w 1.32: the ring stretches any card taller than 1.42, and a
  // bookmark's own 190/56 = 3.39 would be squashed (scripts/bookmarks.mjs)
  // ONE BOOKMARK NOW (client, change 6.pdf p7, 2026-12-14: «էջանշանների
  // նկարը փոխենք, դնենք մի հատանոց լյուբոյ էջանշան զուտ» — change the
  // bookmarks' picture, put just one bookmark, any). Her file -02 (the girl
  // in the yellow skirt, the one in her p7 mockup), whole and 700 tall,
  // centred on a transparent 493×700 card: h/w 1.42, the ring's own limit,
  // so the 3.39-tall bookmark is never squashed. Made with ffmpeg (lanczos,
  // webp q84 with alpha). The old two-bookmark crop stays in public/.
  bookmarks: { tex: "/products/ring-bookmark-one.webp", w: 493, h: 700 },
  // THE FLAT of the tile's poster (no. 04), whole: its h/w is 1.414, inside
  // the ring's 1.42, so nothing needs cutting and nothing is stretched
  // (scripts/posters.mjs checks it)
  posters: { tex: "/products/ring-posters.webp", w: 495, h: 700 },
  // HER A6 CARD NO. 01, whole — the red bird under her own «Armenia
  // Eternal» lettering; h/w 1.408, inside the ring's 1.42 (scripts/eternal.mjs
  // checks it)
  "armenia-eternal": { tex: "/products/ring-armenia-eternal.webp", w: 497, h: 700 },
};

// ---------------------------------------------------------------------------
// HOW ORDERING WORKS — shown on every category page and again above the order
// form. One copy of the truth: this is the REAL flow and nothing else. The
// site takes requests, not payments, and Arpine confirms the total herself.
// ---------------------------------------------------------------------------
export const ordering = {
  title: "How ordering works",
  steps: [
    { k: "Choose", v: "Pick what you like and send the order request — nothing is charged on this site." },
    { k: "Confirm", v: "Arpine replies herself with the final total, postage to your address included." },
    { k: "Pay", v: "You pay only after her confirmation — then the order is made and posted from Yerevan." },
  ],
  /** the same two steps for a buyer who COLLECTS in Yerevan, on the cart's
   *  "Order received" cards: no postage, no address (review 2026-11-19). Built
   *  from the lines above and the pickup option's own words — NOT YET SEEN BY
   *  ARPINE, like the bookmark shelf's honest line. */
  collect: {
    Confirm: "Arpine replies herself with the final total.",
    Pay: "You pay only after her confirmation — then the order is made, and you arrange a time to collect it in Yerevan.",
  } as Record<string, string>,
};

// ---------------------------------------------------------------------------
// DELIVERY — the two ways an order can reach a buyer. Both are things Arpine
// can genuinely do from Yerevan; no courier partner or delivery window is
// promised here, because none is agreed yet. She confirms postage per order.
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// SOCIALS — the card on /contact.
//
// Every tile is a working link. `pending: true` means the href still points at
// the PLATFORM rather than at Arpine's own profile — the card says so plainly
// underneath, so nobody is told these are her accounts before they are.
//
// TO FINISH (one edit per line, nothing else to change): replace `href` with
// her profile URL and delete the `pending` flag. When no line is pending the
// note under the card disappears by itself. Confirm the platforms too — the
// three below are the ones the card was handed with, and Discord is unusual
// for an art shop; if she uses Facebook or Telegram instead, add the icon in
// components/Socials.tsx and change `icon` here.
// ---------------------------------------------------------------------------
// THE THREE ARE HERS NOW (client, change.pdf p9, 2026-09-15): «I have no page
// other than Instagram — keep Instagram and add Telegram and mail instead of
// the other two». Instagram is the handle printed on her own postcard
// mockup's stamp (@arpen_art); mail is the address she gave. Telegram is the
// one still PENDING — no handle arrived — so it keeps the platform href and
// the note under the card stays until it does.
export const socials: Array<{
  label: string;
  href: string;
  icon: "instagram" | "telegram" | "mail";
  pending?: boolean;
}> = [
  { label: "Instagram", href: "https://www.instagram.com/arpen_art/", icon: "instagram" },
  { label: "Telegram", href: "https://t.me/", icon: "telegram", pending: true },
  // WITH A SUBJECT (client, change 4.pdf p16, 2026-10-12: «սա կարա բացվի էն
  // ստանդարտ մեյլ գրելու պատուհանից, որ անգամ ինձ ուղղվի՞» — the envelope
  // opens the standard mail window addressed to me? It did; the subject is
  // added «so it lands right» in her inbox). Site copy, not hers.
  { label: "Email", href: `mailto:${brand.email}?subject=${encodeURIComponent("Enquiry from the ArpenArt site")}`, icon: "mail" },
];

export const delivery = {
  label: "How should it reach you?",
  /** shown under the choices — the one promise the site can keep */
  note: "Delivery is added to the total above. Arpine confirms availability and the final figure by reply; nothing is charged on this page.",
  // -------------------------------------------------------------------------
  // PLACEHOLDER RATES — every `price` below is a stand-in, exactly like the
  // product prices. Arpine must confirm them with whoever she posts through
  // before launch, and may rename a service to the carrier she actually uses
  // (the labels are deliberately generic so the site never claims a courier
  // relationship she has not agreed). `eta` is her own estimate, not a promise
  // by a carrier — the copy says so.
  //
  // The server re-prices delivery from THIS table on every order (see
  // app/api/order/route.ts); the browser never gets to name a price.
  // -------------------------------------------------------------------------
  options: [
    {
      id: "pickup",
      label: "Collect in Yerevan",
      eta: "Arrange a time when she confirms",
      price: 0,
      address: false,
    },
    {
      id: "yerevan",
      label: "Courier in Yerevan",
      eta: "1–2 days",
      price: 1500,
      address: true,
    },
    {
      id: "armenia",
      label: "Post within Armenia",
      eta: "2–5 days",
      price: 2500,
      address: true,
    },
    {
      id: "world",
      label: "International post",
      eta: "10–20 days, customs not included",
      price: 9000,
      address: true,
    },
  ],
};

export type DeliveryOption = (typeof delivery.options)[number];

// ---------------------------------------------------------------------------
// STOCKISTS — where the work can be found in person.
//
// THESE ARE REAL AND CONFIRMED. Arpine sent this list on 2026-08-18: seven
// shops in three towns, with the addresses as she writes them, in Armenian.
// The long stand-in period is over — the `placeholder` machinery that used to
// warn people off travelling is gone with it, because there is nothing left to
// warn about.
//
// ONE THING IS STILL NOT HERS, and it is flagged rather than hidden: the
// COORDINATES. She gave addresses, not pins. Every lat/lng below was geocoded
// afterwards against OpenStreetMap (Nominatim + Overpass, cross-checked
// against the shops' own listings), and `approx: true` marks a pin the survey
// could not put on the doorway. The address is always the thing to trust;
// where a pin is approximate the card says so, beside the map, rather than
// quietly drawing a false precision.
//
// THREE ARE FLAGGED, and each for its own reason — worth keeping, because the
// obvious "fix" for each is to ask her rather than to search harder:
//   note-mote-northern-6  6/2 is the registered address of the Tashir Street
//                         underground gallery, which runs ~400 m under
//                         Northern Avenue with seven entrances. The shop is
//                         inside it; neither Note Mote nor Tashir is mapped.
//                         ±40 m. ASK WHICH ENTRANCE.
//   nrani                 the building tagged 7/8 is mapped as a different
//                         business, but it is 14 m from the Mimino statue,
//                         which is exactly where Nrani is described as being.
//                         Same commercial cluster, ±30 m.
//   crafts-of-armenia     Marzpetuni 10 is a multi-unit tourist compound and
//                         two mapped features 49 m apart both claim the
//                         number. This is the northern one (the Noyan Aygi
//                         courtyard). NEEDS HER CONFIRMATION.
// The other four are exact building matches and are not flagged.
// 2026-10-12 (change 4.pdf p13–14): APRICOT gift store joined Yerevan with an
// exact house-number geocode, and the Dilijan list was reordered to put the
// TIC first. See the entries.
// 2026-11-04 (change 5.pdf p6): «Էս խանութի էս մասնաճյուղը փակվեց 2 օր առաջ,
// հանենք սա» — Note Mote's branch at 10 Northern Avenue, unit 3/1, closed, and
// its entry went. Seven shops now: Note Mote is one shop again, at 6/2 (its id
// and its logo are unchanged).
//
// SHAPE: this list is SHOPS, not towns. It used to be one row per town, which
// stopped being true the moment Yerevan came back with three. Towns are
// derived from it below (`towns`), so adding a shop to a town that already
// exists needs nothing but a new entry here.
//
// TO FINISH: `lines` (which pieces each shop actually carries), phone and
// opening hours — none of which she has sent, so none of which are invented.
// Each renders only when filled.
// ---------------------------------------------------------------------------
export type Stockist = {
  /** unique per SHOP — two branches of one shop would share a name and a
   *  logo, never an id (Note Mote had two until 2026-11-04) */
  id: string;
  shop: string;
  /** which town group this sits under; matches a `Town.id` */
  townId: string;
  /** the address AS SHE SENT IT. This is the authoritative one: it is what a
   *  taxi driver in Yerevan reads. */
  addressAm: string;
  /** transliteration, for everyone who cannot read the line above */
  address: string;
  /** where the DOOR is. Separate from the town centre on purpose: the country
   *  map marks the town, this marks the shop. */
  addressLat: number;
  addressLng: number;
  /** TRUE when the geocoder could only reach the STREET, not the building.
   *  The address is still exact — this is about the pin, and it is printed
   *  beside the map rather than left for someone to discover on the pavement. */
  approx?: boolean;
  /** file in public/stockists/ (see the README there). Absent → the card sets
   *  the shop's initials as a monogram, which is a designed state and not a
   *  missing image. */
  logo?: string;
  /** the mark is drawn for a DARK ground, so the chip goes dark rather than
   *  the mark being recoloured — that would be editing someone else's brand */
  logoDark?: boolean;
  phone?: string;
  hours?: string;
  /** category slugs the shop carries. EMPTY until she says; the row hides. */
  lines: string[];
};

export type Town = {
  id: string;
  town: string;
  /** the province, printed under the town name — "Dilijan" means more with
   *  "Tavush" beside it to anyone placing it on a map */
  region: string;
  /** the TOWN CENTRE. This is what the 3D country map pins. */
  lat: number;
  lng: number;
  shops: Stockist[];
};

export const stockists: Stockist[] = [
  // --- YEREVAN -------------------------------------------------------------
  // MADE BY ARMENIA FIRST (client, change.pdf p7, 2026-09-15): «in the
  // addresses, let the first shop be Made by Armenia». The list renders in
  // this order.
  {
    id: "made-by-armenia",
    shop: "Made by Armenia",
    townId: "yerevan",
    addressAm: "Արամի փողոց 42/1",
    address: "42/1 Arami Street, 0002",
    addressLat: 40.180748,
    addressLng: 44.512319,
    logo: "made-by-armenia",
    lines: [],
  },
  {
    id: "note-mote-northern-6",
    shop: "Note Mote",
    townId: "yerevan",
    addressAm: "Հյուսիսային պողոտա 6/2",
    address: "6/2 Northern Avenue",
    addressLat: 40.183498,
    addressLng: 44.514526,
    approx: true,
    logo: "note-mote",
    lines: [],
  },
  {
    // APRICOT (client, change 4.pdf p13, 2026-10-12): «Ավելացնում ենք նոր
    // խանութ» — «APRICOT gift store», «7/10 buzand st.», her spelling of the
    // name and the street kept. LAST in Yerevan: she said "add", not
    // "first", so it follows Made by Armenia and Note Mote.
    // THE ARMENIAN LINE IS NOT HERS. She sent only the Latin address; this is
    // the street's established Armenian form (OSM names the road «Փավստոս
    // Բուզանդի փողոց»), filled because the field is required and the card
    // prints it first for the taxi driver. Ask her to confirm or replace it.
    // COORDINATES: OSM Nominatim, 2026-10-12, query «7/10 Buzand Street,
    // Yerevan» → node/9856061931 «7/10, Փավստոս Բուզանդի փողոց, Կենտրոն,
    // Երևան, 0010», 40.1794599 / 44.5122542. The HOUSE NUMBER itself resolved
    // (type "house"), so the pin is exact and carries no `approx`.
    // «Buzand», CAPITALISED (2026-10-13). Her note reads «7/10 buzand st.»,
    // typed in passing; Vardan's plan for this round writes it «7/10 Buzand
    // st.». A street is a proper name and an address is a fact, not her copy:
    // lower-case on a public card, beside «Arami Street» and «Northern
    // Avenue», reads as our typo, and this field is also the copy-to-clipboard
    // string and the JSON-LD streetAddress. Her «st.» and «gift store» stay.
    id: "apricot",
    shop: "APRICOT gift store",
    townId: "yerevan",
    addressAm: "Բուզանդի փողոց 7/10",
    address: "7/10 Buzand st.",
    addressLat: 40.1794599,
    addressLng: 44.5122542,
    logo: "apricot",
    lines: [],
  },

  // --- DILIJAN (Tavush) ----------------------------------------------------
  // TIC FIRST (client, change 4.pdf p14, 2026-10-12): «Դիլիջանի բաժնում 1-ին
  // խանութը թող լինի TIC-ը». The other two keep their previous order behind
  // it. The pin's arrival opens the first shop's street map, so from the
  // country map Dilijan now lands on the TIC as well.
  {
    id: "tic-dilijan",
    shop: "Dilijan Tourist Information Center",
    townId: "dilijan",
    addressAm: "Մաքսիմ Գորկու փող. 15/2",
    address: "15/2 Maxim Gorky Street",
    addressLat: 40.739310,
    addressLng: 44.862473,
    logo: "tic-dilijan",
    lines: [],
  },
  {
    id: "anyutis",
    shop: "Anyut Is",
    townId: "dilijan",
    addressAm: "Մյասնիկյան 30/3",
    address: "30/3 Myasnikyan Street",
    addressLat: 40.738609,
    addressLng: 44.867841,
    // NOT logoDark: the Anyutis mark is black line-work on white. It was
    // flagged dark from the name alone, before the file arrived — which would
    // have painted black on black. Look at a mark before deciding its ground.
    logo: "anyutis",
    lines: [],
  },
  {
    id: "nrani",
    shop: "Nrani",
    townId: "dilijan",
    addressAm: "Մ. Գորկի փողոց 7/8",
    address: "7/8 M. Gorky Street",
    addressLat: 40.740403,
    addressLng: 44.865264,
    approx: true,
    logo: "nrani",
    lines: [],
  },

  // --- GARNI (Kotayk) ------------------------------------------------------
  // Crafts of Armenia, 10 G. Marzpetuni Street, Garni is REMOVED: the shop
  // has closed (client, change 6.pdf p24, 2026-12-14: «էս փակվելա, հանենք»).
  // Garni stays in TOWN_META; a town with no shops is filtered out below,
  // so the map, the list and the counts drop it without another edit.
];

/** The towns, in the order they are listed. Coordinates are the town CENTRE —
 *  public geography, and what the 3D map pins. */
const TOWN_META: Omit<Town, "shops">[] = [
  { id: "yerevan", town: "Yerevan", region: "Yerevan", lat: 40.177711, lng: 44.512623 },
  { id: "dilijan", town: "Dilijan", region: "Tavush", lat: 40.741713, lng: 44.872221 },
  { id: "garni", town: "Garni", region: "Kotayk", lat: 40.117484, lng: 44.734059 },
];

/** Towns WITH shops, derived. A town nobody stocks simply does not appear —
 *  there is no "coming soon" state any more, because there is nothing to
 *  promise: she is in seven shops (2026-11-04) and the page can just say so. */
export const towns: Town[] = TOWN_META.map((t) => ({
  ...t,
  shops: stockists.filter((s) => s.townId === t.id),
})).filter((t) => t.shops.length > 0);

export const stockistPage = {
  kicker: "(In person)",
  // HER WORDS (client, change.pdf p7, 2026-09-15) — verbatim
  title: "FIND ARPEN ART IN PERSON",
  copy:
    "Want to see and feel the work in person? Arpen Art pieces are available in selected shops across Armenia. Find your favorite illustrations, gifts and keepsakes — and take a little piece of Armenia with you.",
  /** The one-line summary above the list. Counts are computed, never typed:
   *  a hand-written "seven shops" is a number that goes stale the first time
   *  she is stocked somewhere new. */
  count: (shops: number, towns: number) =>
    `Stocked in ${shops} shop${shops === 1 ? "" : "s"} across ${towns} town${towns === 1 ? "" : "s"}.`,
  /** printed beside the map when the PIN — not the address — is a street-level
   *  estimate. The address above it is exactly what the shop gave us. */
  approx: "Pin placed from the street, not the doorway — check the address above on arrival.",
  /** the same caveat, short enough for a map pin */
  pinApprox: "Approximate — see the address",

  // --- the street map (components/TownStreet.tsx) -------------------------
  mapShow: "Show the street map",
  mapHide: "Hide the street map",
  mapLoading: "Loading the street map",
  /** a grey rectangle under an address is worse than no map */
  mapFail: "The street map could not load. The link below opens it in OpenStreetMap instead.",
  /** ATTRIBUTION IS A LICENCE CONDITION of the tile service, and it is printed
   *  as text because maplibre's own control is focusable and the map host is
   *  aria-hidden. Do not delete it without putting that control back. */
  mapCredit: "OpenFreeMap · © OpenMapTiles · map data from OpenStreetMap contributors",
  mapLarger: "Open a larger map",

  // --- getting there ------------------------------------------------------
  /** The map's own controls. They live OUTSIDE the aria-hidden canvas host —
   *  see LocationCard — so they are real buttons a keyboard can reach, which
   *  is also the only zooming this map has: the wheel is deliberately not
   *  taken, or the map would trap a reader inside a six-item list. */
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  recentre: "Back to the pin",
  /** Every shop in this list is confirmed, so the door is always what the
   *  outbound links point at. The old "directions to the TOWN" fallback is
   *  gone with the stand-in addresses that needed it. */
  directions: "Directions to the door",
  copyAddress: "Copy the address",
  copied: "Copied",
  copyFail: "Could not copy — select the address above instead.",

  // --- nearest to me ------------------------------------------------------
  near: "Find the nearest town",
  nearAsking: "Looking…",
  nearAgain: "Locate me again",
  /** straight-line, and it says so: a road distance would be a claim this
   *  site cannot make without a routing service */
  nearNote: "Distances are straight-line, not by road.",
  nearDenied: "The browser did not share a location. Pick the town you know instead.",
  nearNone: "This browser cannot share a location here. Pick the town you know instead.",
  nearestTag: "nearest to you",
  cue: "Drag to turn the map · choose a town",
  /** There is no closed-card caption. The card's caption slot collapses to
   *  max-height 0 when shut, so anything put there is invisible but still in
   *  the accessibility tree — and a hint saying "open the street map" would be
   *  read out to exactly the phone and no-JS visitors who have no control to
   *  open it with. They get the OSM link instead. */
  /** Credit must name what is actually drawn. Since 2026-10-12 (client,
   *  change 4.pdf p12) the picture AND the outline cut are her painted map —
   *  public/map/relief.webp and mask.png are baked from it — so the old line
   *  («Outline: geoBoundaries (ADM0/ADM1) · Lake Sevan: Natural Earth») had
   *  become a false attribution of her artwork: the ADM1 provinces and the
   *  Natural Earth lake in lib/armenia.json are no longer rendered at all.
   *  What is still open data: the SRTM heights the relief rises with, and the
   *  geoBoundaries bbox every raster and pin is placed in. UI microcopy
   *  change, reported as such. */
  credit: "Map painting: Arpine Baroyan · relief heights: SRTM (NASA/USGS) · frame: geoBoundaries (ADM0).",
};

// ---------------------------------------------------------------------------
// HOME — the scroll story
// ---------------------------------------------------------------------------
export const home = {
  hero: {
    src: "/hero/hero.webp",
    alt:
      "An illustrated young woman with long dark hair smiling beneath a bright sun, against rolling yellow hills and snow-capped mountains",
    // the client's own hero line (2026-08-12), replacing "ARMENIA, / DRAWN
    // BY HAND". Two lines, and the break is theirs: the verb alone, then the
    // phrase it lands on.
    line1: "ILLUSTRATING",
    line2: "THE SOUL OF ARMENIA",
    // «and clay» came off with the cups and plates (change 5.pdf p3,
    // 2026-11-04) — words taken out, none added
    sub: "Original illustration by Arpine Baroyan — on paper, silk and cotton.",
    cta: "See the shop",
    hint: "Scroll",
    // HER NEW HERO WORDS (client, change 6.pdf p1, 2026-12-14), verbatim
    // from her page, with her line break in `say`. They replace line1/line2
    // and sub on the home page (the old ones stay above: `cta` is still the
    // empty cart's button). «Explore the Collection» goes to the shop and
    // «Watch Story» to the stories («էս թող սղուն տանի շոփի բաժին» /
    // «…մեր սթորիների բաժին»). The word «Armenia» is set in Blackmud, her
    // font, once its file arrives (see .ap-hero__word in change6.css).
    pre: "A Little Piece of",
    word: "Armenia",
    by: "Drawn by Arpen Art",
    say: ["Illustrations inspired by the places, people", "and little moments that make Armenia feel like home."],
    explore: "Explore the Collection",
    story: "Watch Story",
  },
  strip: {
    kicker: "(The series)",
    // Arpine's own header for the series (Header - Text.txt, 2026-08-12).
    // TWO LINES, and the break is hers (change.pdf p2, 2026-09-21: «write it
    // in 2 lines, move ARMENIA up to the line»): the verb phrase, then the
    // country.
    // HER NEW TITLE (client, change 6.pdf p2, 2026-12-14): «A LITTLE PUZZLE
    // ADVENTURE», one line, centred over the picture. Her PDF carries it as
    // glyph codes without Unicode; read by its letter pattern (the TT, the
    // ZZ, four E, three L, three spaces) it is exactly these 25 characters.
    // It was «A JOURNEY THROUGH / ARMENIA» (change.pdf p2, 2026-09-21).
    title: ["A LITTLE PUZZLE ADVENTURE"],
    copy:
      "A collection of over 50 illustrations inspired by Armenia’s cities, landscapes, traditions and everyday moments. Each piece tells a unique story — capturing the spirit, colors and memories of Armenia.",
    /** What a picked picture says. STILL only facts we have: its number and
     *  the series. The artworks have no titles yet — see the note at the top
     *  of this file — so nothing here invents one. */
    pickLine: "The Armenia series",
    // «glazed» left with the cups and plates (change 5.pdf p3, 2026-11-04)
    pickBody:
      "One of the fifty-seven original illustrations, painted in Yerevan. Every piece in the shop is printed or painted from one of them.",
    pickCta: "See them in the shop",
    /** THE PUZZLE's words (2026-10-29 — interface microcopy, the site's
     *  voice, NOT hers; Vardan asked for the puzzle, not for words). Only a
     *  picture with pieces in lib/puzzles.ts shows the button. `{…}` slots
     *  are filled by Puzzle.tsx. The numbers a piece is called by follow the
     *  scatter, never the board, so no sentence here gives the answer. */
    puzzle: {
      // «Start Puzzle», her button under the picture (change 6.pdf p2,
      // 2026-12-14); it read «Play the puzzle»
      cta: "Start Puzzle",
      title: "Puzzle",
      // names both ways in sight (review, 2026-10-29: it said only «Drag»)
      hint: "Drag each piece to its place — or tap it, then tap its place",
      keysShort: "Enter picks up · arrows move it · Enter sets it down",
      again: "Scatter again",
      replay: "Play again",
      back: "Back to the picture",
      done: "Complete — in {time}",
      keys: "Each piece is a button. Press Enter to pick one up, the arrow keys to move it over the picture, and Enter to set it down; Escape puts it back. A piece can also be tapped, then tapped into its place on the picture.",
      picked: "Piece {k} picked up — row {r}, column {c}.",
      at: "Row {r}, column {c}.",
      placed: "In place — {n} of {total}.",
      miss: "Not its place — it stays loose.",
      putBack: "Put back.",
      failed: "The picture didn’t load — go back and try again.",
      // IN PLACE (change 5.pdf p1, 2026-11-04 — interface words, the site's
      // voice): the section opens on No. 05 as a puzzle, and the series is
      // one press away. `series` is the bar's way to the cloud (and the
      // phone's disclosure of the rail); `keysWalk` joins `keys` where the
      // eighteen pieces share one tab stop.
      series: "See the series",
      keysWalk: "With nothing picked up, the arrow keys move from piece to piece.",
      piece: "Piece {k} of {total}",
      inPlace: "Piece {k}, in place",
      complete: "Complete — all {total} pieces in place, in {time}.",
      // THE PICTURE STRIP and THE NEXT PICTURE (Vardan's picks, 2026-11-20 —
      // interface words, the site's voice): every picture is one press from
      // its puzzle, and a finished one offers the next three
      choose: "Choose a picture",
      pick: "Play No. {n}",
      earlier: "Earlier pictures",
      later: "More pictures",
      next: "Next picture",
    },
  },
  // The sphere turned from the 57 illustrations to the SHOP (client
  // 2026-08-06), so the copy had to follow: "every picture in the series" was
  // describing what is no longer up there.
  gallery: {
    // NO KICKER (client, change 4.pdf p2, 2026-10-12: «հանենք սա» circled on
    // «(Gallery)»). The title is the band's first line now; HomeView renders
    // no element for it, so nothing is left where it stood.
    // HER WORDS (client, change.pdf p3, 2026-09-15) — verbatim. The old lead
    // carried the "drag to spin" instruction; that now lives only in the
    // canvas's accessible name.
    title: "THE WORLD OF ARPEN ART",
    copy: "Discover Arpen Art’s collection of illustrated goods, where Armenian places, stories and everyday moments become things you can wear, collect, gift and keep.",
    fallback: "Browse the shop",
    /** Said under the buy button rather than discovered on the next page.
     *  EVERY open category needs a choice before it can go in a basket —
     *  six of them need an illustration, and postcards, scarves and hoodies
     *  need a format, style or size — so there is no product on this site
     *  that can honestly be added in one click from here. The button opens
     *  the piece with its picker instead, which is what a variable product
     *  does in any serious shop. */
    // LINE-AWARE since the 2026-10-05 phone package (UI microcopy, not her
    // words). The sentence above was said under every open line, and only
    // the lines with options to set have any: postcards (the illustration and
    // the format) and scarves (the design and the cut) keep it; the lines of
    // fixed pieces — magnets, keychains, sticker sheets — have nothing to
    // configure, only one to pick. Gallery.tsx chooses by the line's
    // `variants`.
    buyNote: {
      choose: "You choose the illustration and the options on the product itself.",
      pick: "Pick your favourite on its page.",
    },
    /** under a globe card whose line is not in the shop yet — a fact about
     *  the catalogue, not a promise about a date */
    soonNote: "This line is being prepared; its price is from Arpine's list.",
  },
  shopIntro: {
    kicker: "(Shop)",
    title: ["THE PICTURES", "COME OFF", "THE PAGE"],
    // the mug clause left with the cups and plates (change 5.pdf p3,
    // 2026-11-04; SPEC p3 names exactly «drop the mug clause» for this line)
    // — those words taken out, nothing else changed. «glazed» stays until
    // Arpine answers (review O6 / L2-fidelity#6, 2026-11-12).
    copy: "Each illustration is printed, painted or glazed onto something you can actually use — a card to send, a scarf to wear.",
  },
  // -------------------------------------------------------------------------
  // FROM THE STUDIO — the strip above the footer. It is BUILT to hold short
  // films from Arpine's Instagram; each panel takes an optional `video`, and
  // the moment one has a src it plays there instead of the still.
  //
  // No film exists yet, and none is invented: the panels show the photographs
  // the shop already uses, of the same pieces, and `pending` says so out loud.
  // Fill in `video` per panel and the note removes itself.
  // -------------------------------------------------------------------------
  studio: {
    kicker: "(In motion)",
    // HER WORDS (client, change.pdf p4, 2026-09-15) — verbatim
    title: "ILLUSTRATIONS IN MOTION",
    copy: "The illustrations come to life — short films inspired by Armenia, created by Arpen Art",
    /** Shown only while no panel has a film. All five have one now, so this
     *  never renders; it stays for the next piece added without one. */
    pending: "Films are still to come; these are photographs of the same pieces.",
    panels: [
      {
        id: "mountains",
        title: "Above the mountains",
        line: "A balloon drifting over the range",
        video: "/studio/studio-mountains.mp4",
        poster: "/studio/studio-mountains.webp",
        w: 540,
        h: 960,
      },
      {
        id: "sheep",
        title: "The sheep",
        line: "A carful on the mountain road",
        video: "/studio/studio-sheep.mp4",
        poster: "/studio/studio-sheep.webp",
        w: 540,
        h: 960,
      },
      {
        id: "opera",
        title: "At the opera",
        line: "Kites over the opera house",
        video: "/studio/studio-opera.mp4",
        poster: "/studio/studio-opera.webp",
        w: 540,
        h: 960,
      },
      {
        id: "night",
        title: "Over the city",
        line: "A swing above the night streets",
        video: "/studio/studio-night.mp4",
        poster: "/studio/studio-night.webp",
        w: 540,
        h: 960,
      },
      {
        id: "moon",
        title: "Under the moon",
        line: "A full moon over the city",
        video: "/studio/studio-moon.mp4",
        poster: "/studio/studio-moon.webp",
        w: 540,
        h: 960,
      },
      // Three more from the client's own drop (2026-08-11). The folder held
      // nine reels; five were already here and three of the remaining six turn
      // out to be the same films (the moon, the swing, the balloon) under
      // different working filenames — checked frame by frame rather than by
      // name, or the strip would have shown the same animation twice.
      {
        id: "monument",
        title: "Mother Armenia",
        line: "The statue above the eternal flame",
        video: "/studio/studio-monument.mp4",
        poster: "/studio/studio-monument.webp",
        w: 540,
        h: 960,
      },
      {
        id: "sofa",
        title: "An evening in",
        line: "Two on a sofa, controllers in hand",
        video: "/studio/studio-sofa.mp4",
        poster: "/studio/studio-sofa.webp",
        w: 540,
        h: 960,
      },
      {
        id: "window",
        title: "At the window",
        line: "Apples on the table, mountains beyond",
        video: "/studio/studio-window.mp4",
        poster: "/studio/studio-window.webp",
        w: 540,
        h: 960,
      },
      // SEVEN MORE from the client's 2026-09-15 drop (change.pdf p4: "add the
      // animations from this folder"). Eight arrived; one — the balloon over
      // the range — is the film already above as `mountains` (same 18.667 s
      // to the frame, same composition), so it is not shown twice. Titles and
      // lines describe the frame, nothing more, as with the eight before.
      { id: "pomegranates", title: "Two pomegranates", line: "Arm in arm, on a blue ground", video: "/studio/film-01.mp4", poster: "/studio/film-01.webp", w: 540, h: 960 },
      { id: "square", title: "Coffee at the square", line: "A cup at the window, the Government House beyond", video: "/studio/film-03.mp4", poster: "/studio/film-03.webp", w: 540, h: 960 },
      { id: "lanterns", title: "Under the lanterns", line: "Paper lanterns over a night terrace", video: "/studio/film-04.mp4", poster: "/studio/film-04.webp", w: 540, h: 960 },
      { id: "cascade", title: "A glass at the Cascade", line: "Wine at the window, the Cascade below", video: "/studio/film-05.mp4", poster: "/studio/film-05.webp", w: 540, h: 960 },
      { id: "chapel", title: "In the chapel window", line: "Two in a bell tower over the hills", video: "/studio/film-06.mp4", poster: "/studio/film-06.webp", w: 540, h: 960 },
      { id: "wave", title: "The wave", line: "A cup raised to a wave on the rocks", video: "/studio/film-07.mp4", poster: "/studio/film-07.webp", w: 540, h: 960 },
      { id: "hill", title: "The church on the hill", line: "Red hair in the wind below a hilltop church", video: "/studio/film-08.mp4", poster: "/studio/film-08.webp", w: 540, h: 960 },
    ] as Array<{
      id: string;
      /** Titles and lines DESCRIBE THE FRAME and nothing more. These are her
       *  own animations, from the client's own drop, and no story, occasion or
       *  meaning is attached to them here that is not visibly in the picture. */
      title: string;
      line: string;
      /** self-hosted, so the home page still contacts nobody */
      video?: string;
      poster?: string;
      /** The film's real pixel size. The open panel is BUILT from this — its
       *  width is whatever carries this shape at the strip's height — so a
       *  landscape film added later widens its own frame instead of being
       *  letterboxed into a vertical one. */
      w?: number;
      h?: number;
      /** the older form: a still from lib/products.json. Either works. */
      media?: string;
      shot?: number;
    }>,
  },
  contact: {
    kicker: "(Contact)",
    title: "COMMISSIONS & WHOLESALE",
    // HER WORDS (client, change.pdf p9, 2026-09-15) — verbatim
    copy:
      "For commissions, wholesale enquiries, collaborations or questions about an order — send a message and Arpine will get back to you personally.",
    send: "Send",
    sending: "Sending…",
    ok: "Thank you — your message is on its way.",
    // NOT DELIVERED (client, change 4.pdf p16, 2026-10-12: «իմ մեյլին նամակ
    // կգա՞»). Until the Vercel variables are set the route only logs the
    // message, and the old line («was received … please also reach out»)
    // read as a success; this one says it did not go out from the site and
    // hands the typed message to the visitor's mail app (ContactBlock.tsx).
    // Site copy, not hers.
    logged: "Your message could not be sent from the site yet. Please send it to Arpine directly:",
    mailApp: "Open in your mail app",
    failed: "That did not send. Please try again, or reach out directly:",
    fields: { name: "Name", email: "Email", message: "What can Arpine help with?" },
    consent: "I agree to be contacted about this enquiry",
    // site copy, not hers (2026-10-05): the cart's form borrowed the line
    // above, so a buyer agreed to be contacted about an "enquiry" while
    // sending an order. Same sentence, the cart's own noun.
    consentOrder: "I agree to be contacted about this order",
  },
  footer: {
    toTop: "To top",
    legal: [
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
    ],
  },
};

// ---------------------------------------------------------------------------
// LOOKBOOKS — the scroll showcase under a product, for the categories that
// have been photographed properly. A category with no entry here simply does
// not get one; nothing else on its page changes.
//
// `order` is the reading order of lib/products.json ids, and it is not
// arbitrary: the first photograph becomes the plate at the centre of the zoom
// and the third lands in the one tall slot, so a portrait shot belongs there.
// ---------------------------------------------------------------------------
export type Lookbook = {
  // no `kicker` since 2026-10-12 (client, change 4.pdf p11: «(CARRIED)»
  // circled on the tote lookbook, «հանենք սա») — the title opens the head
  title: string;
  copy: string;
  /** one short line, shown midway through the zoom — keep it factual */
  caption: string;
  alt: string;
  order: string[];
};

/** Categories that open with the drifting-columns overture before the counter.
 *  Add a slug here once its photography exists — nothing else changes. */
export const overtures: Record<string, { kicker: string }> = {
  // hoodies left (change 6, 2026-12-14): the T-shirts page is her 24 designs
  // now (p14), and this opener drew the template's «apparel» photographs —
  // hoodies among them — above the page's own heading.
};

/** Categories that open with the scroll-morph hero (scatter → line → ring →
 *  arc). Uses the ARTWORK, so it needs no product photography at all. */
export const morphs: Record<string, { intro: string[]; cue: string; title: string; copy: string }> = {
  postcards: {
    // HER WORDS (client, change.pdf p15, 2026-09-15) — verbatim; the break
    // into two lines is hers too (change.pdf p10, 2026-09-21)
    intro: ["SEND", "A LITTLE ARMENIA"],
    cue: "Scroll",
    title: "Postcards",
    copy: "Illustrated postcards inspired by Armenia — its cities, landscapes, people and everyday moments. A little piece of home, ready to travel wherever you send it.",
  },
};

// ---------------------------------------------------------------------------
// SCARVES — three fixed designs (client drop, 2026-09-15: twelve photographs
// and four text files). Every word below is hers, transcribed from those
// files unedited: `Scarf.txt` is the section, `1.txt` and `3.txt` carry a
// title and a paragraph, `2.txt` carries a PARAGRAPH ONLY — so the second
// design is numbered, the way everything untitled on this site is, rather
// than given a name she did not write. `shots` are ids in products.json's
// scarves roll, flat print first, then the wall, the rail, the worn/folded one.
// ---------------------------------------------------------------------------
export const scarfDesigns = {
  // no kicker since 2026-10-12 (client, change 4.pdf p3: «(ON SILK)» circled)
  title: "A Little Armenia to Take With You",
  copy:
    "Each scarf brings together a different story from Armenia — its mountains, cities, people, memories and dreams. Wear it as a colorful reminder of a place that stays close to the heart.",
  add: "Add to cart",
  // THE CONFIRMATION NAMES THE STYLE (mobile pass, 2026-10-05 — interface
  // words, not hers). The one Style choice sits at the top of the page —
  // 2,127px above the third design's Add at 390x664 — and the line used to
  // say only «Added to your cart.», so nothing near the button said WHICH cut
  // was added (UX laws M4). `{style}` is the chosen option, verbatim; with no
  // Style on the line the dash and the slot are dropped (ScarfDesigns.tsx).
  added: "Added to your cart — {style}.",
  // THE PRICE LINE'S ONE WORD (client, change 3.pdf p7, 2026-10-01: «ինչ-որ
  // մի տեղ գինն էլ ավելացնենք՝ 8000 դրամ»). The FIGURE is not here — the page
  // reads it from `categories[scarves].from`, the field the cart and
  // /api/order price from. "each" is the site's own word, the one the
  // magnets, the keychains and the 3D stickers already put after theirs.
  each: "each",
  // THE SECOND DESIGN'S PRINT (shot 05) IS HER 2026-10-01 FILE (change 3.pdf
  // p8: «փոխենք նկարը սրանով» — the same square without the small red figure
  // on the hill). Same id, same paths; made by scratchpad/assets-1001-scarf.cjs.
  designs: [
    {
      id: "01",
      name: "Armenia in Every Detail",
      copy: "A colorful journey through Armenia, bringing together its landscapes, landmarks, people and stories in one illustrated piece. From Mount Ararat and Yerevan to iconic symbols of Armenian culture, every detail carries a little piece of the country.",
      shots: ["01", "02", "03", "04"],
    },
    {
      id: "02",
      name: "Scarf no. 02",
      untitled: true,
      copy: "A joyful portrait of Armenia under its bright golden sun. Surrounded by colorful mountains and landscapes, a familiar Arpen Art character celebrates the warmth, beauty and vibrant spirit of the country.",
      shots: ["05", "06", "07", "08"],
    },
    {
      id: "03",
      name: "A Journey Above Armenia",
      copy: "A dreamlike journey through the Armenian highlands, where colorful mountains meet the open sky. Mount Ararat rises in the distance as a symbol of home, while the hot-air balloon brings a sense of freedom, adventure and wonder.",
      shots: ["09", "10", "11", "12"],
    },
  ] as Array<{ id: string; name: string; untitled?: boolean; copy: string; shots: string[] }>,
};

// ---------------------------------------------------------------------------
// STICKER SHEETS — the folders on /shop/stickers.
//
// Arpine's 2026-08-19 drop is six SHEETS, each delivered as three pictures:
// the flat print file and two mockup photographs. The page shows them as six
// folders side by side — hover fans a folder's three pictures, opening it
// spreads them out to look through (StickerFolders.tsx).
//
// The names are ORDINALS, not titles: the sheets arrived numbered 1–6 and
// nothing else, and this site does not invent titles the artist has not
// given (same rule as the artworks). The spec line is read off her own print
// filenames — "158x200 x 20" — so it is a fact, not a guess.
// `shots` are ids in products.json's stickers roll, print first.
// ---------------------------------------------------------------------------
export const stickerSheets = {
  // no kicker since 2026-10-12 (client, change 4.pdf p5: «(THE SHEETS)» circled)
  // HER WORDS, 2026-08-23. She also named what the six sheets ARE, which
  // nothing here had said: a set is "a group of illustrations connected by a
  // common story, place, feeling or idea" — they are themed, not six
  // arbitrary twenties. The size and count she left out are not lost; they
  // are the `spec` line on every folder below (the category's spec table
  // that also carried them left on 2026-10-12, change 4.pdf p5).
  title: "STICKER COLLECTION",
  copy: [
    "A collection of stories, one sticker at a time.",
    "Each sticker set brings together a group of illustrations connected by a common story, place, feeling or idea. Inspired by Armenia, its culture, landscapes and everyday moments, every set is designed to tell a little story wherever you take it.",
    "Use them to personalize your notebooks, laptops, phones, water bottles, travel gear, packaging and more — or simply collect your favorite pieces of Armenia.",
  ],
  spec: "158 × 200 mm · 20 stickers",
  /** the label on each folder's own buy button — the grids' one label since
   *  the look review (2026-11-21; it was «Add this sheet»). Which sheet it
   *  adds is the button's description, the price line naming the sheet. */
  add: "Add to cart",
  added: "Added to your cart.",
  /** shown once a folder is open, on the live layer only */
  hint: "Drag a picture down, press Escape, or press the folder again to close it.",
  sheets: [
    { id: "1", name: "Sheet 01", shots: ["01", "02", "03"] },
    { id: "2", name: "Sheet 02", shots: ["04", "05", "06"] },
    { id: "3", name: "Sheet 03", shots: ["07", "08", "09"] },
    { id: "4", name: "Sheet 04", shots: ["10", "11", "12"] },
    { id: "5", name: "Sheet 05", shots: ["13", "14", "15"] },
    { id: "6", name: "Sheet 06", shots: ["16", "17", "18"] },
  ],
};

// ---------------------------------------------------------------------------
// 3D STICKERS — the lane on /shop/3d-stickers.
//
// 48 designs, flown past on a receding diagonal as the page is scrolled, and
// the lane NEVER ENDS: after the forty-eighth comes the first again (client
// 2026-08-22, "scroll must not finish but start circle from first after
// reached last"). Click one and it comes to the middle, big, with its price
// and a way to buy it.
//
// No titles again: the designs arrived numbered and nothing else, so a card
// says "No. 07" and the series, exactly as the artworks do.
// ---------------------------------------------------------------------------
// HER WORDS, 2026-08-31 — the heading and the paragraph are transcribed from
// the text file that arrived with the twenty-four photographs, unedited. The
// cue and the pill are mine: they are instructions for the pointer, not claims
// about the product, which is the only kind of copy this file writes for her.
// `satisfies` binds this to the type the section reads, so a field the type
// drops cannot linger here unread — the «(On your keys)» kicker did exactly
// that after it left the page (client, change 4.pdf p7, 2026-10-12).
export const keychainWall = {
  title: "Little Stories to Carry",
  copy: [
    "Small illustrations, big memories. Each Arpen Art keychain brings a little piece of Armenia with you — from familiar Yerevan scenes to colorful places and stories inspired by Armenian culture.",
  ],
  cue: "Drag a keychain to turn it",
  grab: "Drag to rotate",
  add: "Add to cart",
  added: "Added to your cart.",
} satisfies KeychainWall;

// HER WORDS, 2026-08-31 — title and paragraph from the text file in the magnet
// drop, unedited. `all`, `add` and `added` are interface words (labels, not
// claims). The «(On the fridge)» kicker, the «Click a magnet…» cue and the
// reserved door slot's «coming» left with the fridge scene they belonged to
// (client, change 4.pdf p8–p9, 2026-10-12 — MagnetFridge.tsx).
export const magnetFridge = {
  title: "Little Pieces of Armenia",
  copy: [
    "Bring a little piece of Armenia to your home. Each Arpen Art magnet features an original illustration inspired by Armenian places, landscapes, culture and everyday moments — a small keepsake to remember Armenia by.",
  ],
  all: "The whole set",
  add: "Add to cart",
  added: "Added to your cart.",
};

// BOOKMARKS — /shop/bookmarks (client, change 5.pdf p4, 2026-11-04).
// `title` and `copy` are HER WORDS, verbatim from the page («A LITTLE STORY
// BETWEEN PAGES» and the three lines under it, joined where her box wraps).
// Everything else is interface wording in the site's voice, not hers:
// `add`/`added` are the magnets' own two, `item` names a design the way
// every fixed item is named («Magnet no. 05»), `back` captions the one
// picture of the shared back in the page head, and `backAlt` says what her
// file -01 shows. `turn` finishes each card's button name («Bookmark no. 05:
// show the back»), whose pressed state says which side is up.
export const bookmarkShelf = {
  title: "A LITTLE STORY BETWEEN PAGES",
  copy: "Illustrated bookmarks inspired by Armenia, made to bring a little color and a piece of home to every reading moment.",
  item: (id: string) => itemNames.bookmarks?.[id] ?? `Bookmark no. ${id}`,
  back: "The back of every bookmark",
  backAlt: "The back of the bookmark: a reading log with columns for the date, the title and a star rating",
  turn: "show the back",
  add: "Add",
  added: "Added to your cart.",
  /** said once under the price — the shared `honestLine` (every line page
   *  says it since 2026-11-21) */
  honest: honestLine,
  ask: "Ask about this",
  inCart: (n: number) => `In cart · ${n}`,
};

// POSTERS — /shop/posters (client, change 5.pdf p5, 2026-11-04).
// `title` and `copy` are HER WORDS, verbatim from the page («ART THAT BRINGS
// WALLS TO LIFE» and the three lines under it, joined where her box wraps).
// Her title is one line; it is set on two here, one entry per line as the
// totes' title is, because the head is the totes' two columns — title left,
// paragraph right — and a fixed break cannot re-wrap when the display face
// arrives. Joined with a space the two entries are her line, word for word,
// and that is what the heading reads to anything that takes its text.
// Everything else is interface wording in the site's voice, not hers: `item`
// names a poster the way every fixed item is named («Tote bag no. 01»), `cue`
// and `cueTouch` say what a poster does when pressed (the totes' pair), and
// `open` is the window's words, the totes' own. No size, paper or frame is
// named anywhere: she has not given them.
export const posterGallery = {
  title: ["ART THAT BRINGS", "WALLS TO LIFE"],
  copy: "Illustrated stories of Armenia, made to bring color, character and a little inspiration to your space.",
  item: (id: string) => itemNames.posters?.[id] ?? `Poster no. ${id}`,
  /** what her wall photograph shows, after the poster's name */
  onWall: "on a wall",
  cue: "Click a poster to see it on the wall",
  cueTouch: "Tap a poster to see it on the wall",
  open: { each: "each", add: "Add to cart", added: "Added to your cart.", close: "Close" },
};

// ARMENIA ETERNAL — /armenia-eternal (client, change 5.pdf p9 + p10,
// 2026-11-04). `title`, `sub`, `body`, `forms` and `close` are HER WORDS,
// verbatim from p10 («Բաժնի տեքստը» — the section's text), joined where her
// box wraps; «genera-tions» is her line break, written «generations». Her
// block opens with «ARMENIA ETERNAL», the same words as the title above it,
// so the page prints them once, as the h1. Her sentence naming «a curated
// sticker set» stays as she wrote it although no sticker files came with
// it: the page shows no sticker group until she sends them.
// Everything else is interface wording in the site's voice, not hers: `item`
// names a piece in its group («No. 03» under «Square postcards»; the cart's
// fuller words are `itemWords`), `turn` finishes a card's button name
// («Square postcard no. 03: show the back» — the bookmarks' word), `whole`
// opens a runner's full length, `larger` a scarf's print, and the `alt`s
// say what her photographs show. No price, size, paper or envelope wording
// beyond her own: she has given none.
export const armeniaEternal = {
  title: "Armenia Eternal",
  sub: "Inspired by the timeless beauty of Armenian manuscripts.",
  body: [
    "Drawing inspiration from the rich ornamental world of Armenian illuminated manuscripts, Armenia Eternal brings the beauty of ancient visual traditions into a contemporary collection of illustrations.",
    "Flourishing trees, graceful birds and intricate decorative motifs come together in a celebration of Armenian heritage, imagination and artistic expression. Echoing the colors and spirit of medieval Armenian book art, each illustration offers a fresh interpretation of a visual tradition that continues to inspire across generations.",
  ],
  forms:
    "The collection is available in several forms: illustrated postcards, each paired with its own kraft envelope, wearable scarves, and a curated sticker set — little pieces of Armenian art to keep, share and carry with you.",
  close: "An ancient inspiration, retold through contemporary illustration.",
  item: (no: string) => `No. ${no}`,
  turn: "show the back",
  whole: "See the whole runner",
  larger: "see it larger",
  add: "Add to cart",
  added: "Added to your cart.",
  closeWindow: "Close",
  each: "each",
  alt: {
    worn: "A scarf from Armenia Eternal, worn knotted at the neck",
    table: "The navy table runner from Armenia Eternal on a laid dining table",
    og: "Three Armenia Eternal postcards by Arpine Baroyan on her navy table runner",
  },
};

export const stickers3d = {
  // no kicker since 2026-10-12 (client, change 4.pdf p6: «(DOMED)» circled)
  // HER WORDS, 2026-08-23 — heading and body both. What was here before was
  // mine ("Forty-eight, on a loop") and it described the LANE; hers describes
  // the product, which is what a shop page is for. The instruction the old
  // lede carried lives in `cue`, bottom-right, where it belongs.
  title: "3D STICKERS",
  copy: [
    "Bring a little piece of Armenia to life. Playful 3D illustrations inspired by Armenia, its places, culture and everyday moments — made to add a little personality wherever you stick them.",
  ],
  cue: "Scroll to surf · click to open",
  /** the plain layer's cue, where a phone gets no lane and no hover (mobile
   *  pass, 2026-10-05) — interface words in the same voice as
   *  toteBags.cueTouch, not her copy */
  cueTouch: "Tap a sticker to open it",
  /** over the grid that follows the lane (change 6.pdf p21) — the magnets' words */
  all: "The whole set",
  /** shown on the opened card */
  open: { series: "The Armenia series", add: "Add to cart", close: "Close", added: "Added to your cart." },
};

// ---------------------------------------------------------------------------
// TOTE BAGS — the four designs, shown the way the client asked for
// (2026-08-24, pointing at shadcnblocks' "gallery1"): a row of cards where
// hovering one expands it and shrinks the rest.
//
// Heading and copy are HERS, from tote bag.txt, verbatim.
//
// No invented names again: the bags arrived as four numbered folders, so a
// card says "No. 01" and the series, exactly as the artworks and the 3D
// stickers do. The badges are not decoration either — both repeat the tote
// lookbook's caption below («Natural cotton · printed in Yerevan») word for
// word, so they cannot start claiming something the page does not. (They
// used to be read against the category's spec rows too; those left on
// 2026-10-12, change 4.pdf p10.)
// ---------------------------------------------------------------------------
export const toteBags: GalleryWords = {
  // no kicker since 2026-10-12 (client, change 4.pdf p10: «(TOTE BAGS)» circled)
  // HER TWO LINES (client, change 3.pdf p6, 2026-10-01: «2 տողով սարքել էս
  // տեքստը» — "make this text two lines", with the break drawn after the
  // comma). One entry per line, the way `about.title` and the series title
  // are modelled; the words themselves are unchanged.
  title: ["A LITTLE ARMENIA,", "WHEREVER YOU GO"],
  // …and the paragraph BESIDE the heading, not under it (same page: «էս էլ
  // բերել կողքը»). Two entries because her text file breaks there — the
  // second sentence keeps its own line in the right-hand column.
  copy: [
    "Inspired by Armenia’s cities, landscapes and stories, these illustrated tote bags turn everyday essentials into wearable memories.",
    "Carry the colors and spirit of Armenia with you.",
  ],
  badges: ["Natural cotton", "Printed in Yerevan"],
  /** Said once under the row. It used to promise only the hover, and a click
   *  did nothing — which is exactly what she reported (change 3.pdf p4: «երբ
   *  որ քլիք եմ անում նկարի վրա, ոչ մի բան չի բացվում»). The first is for a
   *  pointer that can hover; the second is what a phone gets, where there is
   *  no hover to promise. Interface words, not her copy. */
  cue: "Hover a bag to see it carried · click to open",
  cueTouch: "Tap a bag to open it",
  series: "The Armenia series",
  /** the window a card opens (change 3.pdf p4: «թող բացվի պատուհանիկ ու բերի
   *  իմ ուղարկած 2 նկարը ամեն տեսակի» — "let a little window open and bring
   *  my two pictures of each kind"). The same four interface words the 3D
   *  stickers' window uses; nothing here describes the product. */
  open: { each: "each", add: "Add to cart", added: "Added to your cart.", close: "Close" },
};

/** The words a ToteGallery shows. The totes' are the object above; since
 *  change 6 (p14, 2026-12-14) the T-shirts and the puzzles open in the same
 *  gallery with their own. Empty `badges`/`series` are simply not drawn. */
export type GalleryWords = {
  title: string[];
  copy: string[];
  badges: string[];
  cue: string;
  cueTouch: string;
  series: string;
  open: { each: string; add: string; added: string; close: string };
  /** what one item is called — «Tote bag no. 02» */
  noun?: string;
  /** one line under the price in the window */
  note?: string;
  /** the cards' frame: the totes' tall crop, or the picture's own portrait */
  frame?: "tall";
  alt?: { card: (id: string) => string; first: (id: string) => string; worn: (id: string) => string };
};

/** /shop/hoodies — the T-shirts. The title is the line's own blurb, her words
 *  since 2026-09-15; there is no paragraph of hers for this page yet, so none
 *  is written for her. */
export const tshirtWords: GalleryWords = {
  title: ["WEAR YOUR FAVORITE", "ARMENIAN STORY"],
  copy: [],
  badges: [],
  cue: "Hover a T-shirt to see it worn · click to open",
  cueTouch: "Tap a T-shirt to open it",
  series: "",
  open: toteBags.open,
  noun: "T-shirt",
  // the size is hers to confirm: no size list of hers exists yet
  note: "Arpine confirms your size when she replies.",
  frame: "tall",
  alt: {
    card: (id) => `T-shirt no. ${id}, printed with an illustration by Arpine Baroyan`,
    first: (id) => `T-shirt no. ${id}, laid flat`,
    worn: (id) => `T-shirt no. ${id}, worn`,
  },
};

/** /shop/puzzles — her six pictures, 80 pieces each («80 հատանոց են»). */
export const puzzleWords: GalleryWords = {
  title: ["80-PIECE PUZZLES"],
  copy: [],
  badges: ["80 pieces"],
  cue: "Click a puzzle to open it",
  cueTouch: "Tap a puzzle to open it",
  series: "",
  open: toteBags.open,
  noun: "Puzzle",
  frame: "tall",
  alt: {
    card: (id) => `Puzzle no. ${id}, an illustration by Arpine Baroyan`,
    first: (id) => `Puzzle no. ${id}, the whole picture`,
    worn: () => "",
  },
};

// ---------------------------------------------------------------------------
// STUDIO STORIES — /stories (client, change.pdf p12, 2026-09-21: «we are
// adding a new section», a Drive folder of texts, photographs and two
// television features).
//
// EVERY WORD BELOW IS HERS, transcribed from her eleven text files unedited
// (six from 2026-09-21, five from the `p2-*` folders of her 2026-10-01 round)
// — headings, date lines, paragraphs, the closing lines. Two things in them
// are hers to reconcile, not mine to fix, so they stand as written:
//   · the 2022 file is headed "A JOURNEY THROUGH ILLUSIONS" and its own
//     paragraph calls the show “A Journey Through Illustrations”;
//   · the Dilijan file is dated 07.07.2025 while the poster in the same
//     folder says 07 June.
// The two 2022/2024 films are placed by their own lower-thirds — the Union's
// vice-president speaks in one, the Narekatsi Art Institute in the other.
//
// ROUND 3 (client, change 3.pdf p9 + p11, 2026-10-01):
//   · THE PHOTOGRAPHS ARE PLACED BY HER FOLDERS, no longer by what is in
//     them. «Խառնվել են նկարները… խնդրում եմ նորից ըստ պապկաների ստուգես»:
//     placing by eye had put the three Akn eye renders into the Dilijan
//     show and two pieces from other folders into the Akn story. Every
//     `photos` list below is one Drive folder, lead first, built by
//     scratchpad/assets-1001-stories.cjs — which is where the folder → story
//     table lives. Dilijan leads with the photograph of Dilijan («հիմնական
//     նկարն էլ դիլիջանի ֆոտոն դնենք»); the eye pieces are ONLY in akn-eye.
//   · FIVE NEW STORIES («Նոր բաժիններ ենք ավելացնում»), each from its own
//     text file, unedited. They carry no date line of their own, so `when`
//     is only what she gave: the date in the folder's name (and "2024–2025"
//     for the music project) — no place is added that she did not write.
//     The Akn story gets its folder's date the same way.
//   · NEWEST FIRST («ամենանորը ամենասկզբում»).
//   · Three more things that are hers to settle and stand as she sent them:
//     the music text has no title line, so its first line is the title; the
//     first-solo poster in her folder says 16 Sep at Zangak while the text
//     says 22.10.2022 at the Artists' Union; and the Akn text still has the
//     sentence she replaced on /about ("has had two solo exhibitions") — it
//     is that page's own wording, in her folder as before.
// ---------------------------------------------------------------------------
export type Story = {
  id: string;
  /** her date line, verbatim */
  when: string;
  title: string;
  /** the heading-like lines she sets between a title and its text ("A story
   *  about Arpen Art, …", "Age 5+"), verbatim and in her order */
  sub?: string[];
  /** her paragraphs, in order; the last one is her closing line */
  body: string[];
  /** her text ends on a full paragraph, not on a one-line closing sentence —
   *  so the last paragraph is set as a paragraph, not as the pull line */
  plainEnd?: true;
  /** ids in lib/stories.json — the first is the card's lead picture */
  photos: string[];
  /** a film, self-hosted. A television feature keeps its sound and starts
   *  muted; `loop` is for a clip of a few seconds (an animated illustration),
   *  which would otherwise stop before it has been looked at */
  film?: { src: string; poster: string; label: string; loop?: true };
  /** the full interview, in the language it was given */
  more?: { label: string; lang: string; paragraphs: string[]; credit: string };
  link?: { label: string; href: string };
};

export const stories = {
  // the kicker «(Studio stories)» is gone (client, change 4.pdf p15,
  // 2026-10-12: «սա հանենք») — the title stands first on the cover
  title: "STUDIO STORIES",
  copy: "Exhibitions, interviews, collaborations and stories from Arpen Art.",
  watch: "Watch the feature",
  entries: [
    {
      id: "agbu-2026",
      when: "10.09.2026",
      title: "TURNING ARMENIA’S HERITAGE INTO ART",
      sub: ["A story about Arpen Art, illustration and cultural entrepreneurship"],
      body: [
        "Graphic designer and artist Arpine Baroyan transforms the impressions she draws from Armenia’s historical and cultural monuments into contemporary, functional illustrations — from postcards and notebooks to bags and scarves.",
        "Through Arpen Art, her work aims to bring Armenian culture into everyday life in a modern and accessible way, turning familiar places and cultural symbols into objects that can be carried, shared and remembered.",
        "Arpine took part in the AGBU “Women Entrepreneurs” program, where she gained valuable knowledge in business development, registration, cost calculation and effective communication with customers.",
        "At the end of the program, she was awarded a business development grant, which she planned to invest in new equipment. This support would allow her to become less dependent on external printing services, bring more of the production process into her own studio, and reduce production costs.",
        "Today, Arpine is working on a new original illustration series dedicated to the regions and picturesque towns of Armenia, continuing to explore the country through her own visual language.",
        "From heritage to illustration. From illustration to everyday life.",
      ],
      // her folder holds the text and the feature, no photographs
      photos: [],
      film: {
        src: "/stories/film-agbu.mp4",
        poster: "/stories/film-agbu.webp",
        // what the frames themselves show: a television report, its headline
        // band and name plate set in Armenian. The spoken language was not
        // checked by ear, so only the titles are named.
        label: "Television feature about Arpine Baroyan and Arpen Art — on-screen titles in Armenian",
      },
    },
    {
      id: "tales-2026",
      when: "17.08.2026",
      title: "FROM WORDS TO IMAGES",
      sub: ["Illustrating “Հիշելու հեքիաթներ” by Arpi Maghakyan"],
      body: [
        "Arpen Art created the illustrations for “Հիշելու հեքիաթներ” a new collection of stories by Armenian author Arpi Maghakyan.",
        "The book brings together eight true-to-life and magical tales inspired by the lives of important figures from Armenian history and culture. It is a journey into the depths of Armenia’s past, where readers encounter remarkable personalities such as Komitas, Hovhannes Tumanyan, Ghazaros Aghayan, Khrimian Hayrik, Momik, Trdat the Architect, and others.",
        "Through illustration, Arpen Art translates these stories into a visual language — bringing historical figures, places and moments to life while creating a bridge between the past and a new generation of readers.",
        "A book where history, imagination and illustration meet.",
      ],
      // the book's cover, an open spread, two of the illustrations.
      // THE LEAD IS HER STUDIO RENDER (change 5.pdf p8, 2026-11-04: «փոխենք
      // էս նկարը էս մեկով էլ՝»), under a new id because /stories/* is cached
      // for a day; it replaced the wooden-table photograph, whose files are
      // gone. Made by scratchpad/assets-1104-stories.cjs.
      photos: ["tales-cover", "tales-mockup-5", "tales-a5-02", "tales-a5-06"],
    },
    {
      id: "vardavar-2026",
      when: "26.06.2026",
      title: "VARDAVAR — A STORY ACROSS BORDERS",
      sub: ["A children’s book by Tamar Panossian, illustrated by Arpine Baroyan", "Age 5+"],
      body: [
        "Written by Tamar Panossian, an Armenian author based in Montreal, Canada, Vardavar is a children’s book inspired by one of Armenia’s beloved traditions.",
        "For this project, Arpen Art created the illustrations, bringing the story into a colorful visual world designed for young readers.",
        "Created across borders, the book is a small but meaningful connection between Armenia and the Armenian diaspora — carrying a piece of Armenian culture, tradition and imagination from one generation to the next.",
      ],
      plainEnd: true,
      photos: ["vardavar-mockup-4", "vardavar-mockup-5", "vardavar-7452"],
    },
    {
      id: "wishes-2025",
      when: "24.11.2025",
      title: "365 WISHES",
      sub: ["A children’s book by Tamar Panossian, illustrated by Arpine Baroyan"],
      body: [
        "Written by Tamar Panossian, an Armenian author based in Montreal, Canada, 365 Wishes is a heartfelt book dedicated to little Raffi and to all the Armenian children who continue to inspire Tamar through their dreams, curiosity and imagination.",
        "For this special project, Arpen Art created the illustrations, giving each page its own colorful visual character and helping bring the world of the book to life.",
        "At the heart of 365 Wishes is a simple and beautiful idea: one wish for every day of the year — a collection of hopes, dreams and little moments created especially for children.",
      ],
      plainEnd: true,
      // the cover first, then two spreads
      photos: ["wishes-mockup-13", "wishes-mockup-01", "wishes-mockup-07"],
    },
    {
      id: "dilijan-2025",
      when: "07.07.2025 · DILIJAN · RESTART BOUTIQUE HOTEL",
      title: "A PLACE FULL OF MEMORIES",
      body: [
        "In July 2025, I presented a selection of my illustrations at Restart Boutique Hotel in Dilijan, bringing together works created at different moments of my artistic journey.",
        "The location made this exhibition especially meaningful to me. Dilijan has always held a special place in my heart — a place connected to warm memories, familiar landscapes and moments I continue to carry with me.",
        "It felt natural to bring my work back to a place that has inspired so many feelings and memories over the years.",
        "A collection of illustrations, shown in a place that feels a little like home.",
      ],
      // her «21.06.2025 դիլիջան» folder: Dilijan itself leads (her note on
      // p9), then the poster ("Beyond the Hidden Border — Exhibition by
      // Arpine Baroyan, RestArt Boutique Hotel Dilijan") and the four works
      photos: ["dilijan-lzav", "dilijan-poster", "dilijan-20230505", "dilijan-9201", "dilijan-02", "dilijan-vvv"],
    },
    {
      id: "media-m-2025",
      when: "07.03.2025 · MEDIA M",
      title: "IN CONVERSATION WITH ARPINE",
      body: [
        "An interview about illustration, Armenian culture and the stories behind Arpen Art. In conversation with Media M, Arpine shares her creative journey, the ideas behind her work, and her vision for bringing Armenian stories into contemporary illustration.",
        "Read the full interview below.",
      ],
      photos: ["interview-7131"],
      more: {
        label: "Read the full interview (in Armenian)",
        lang: "hy",
        paragraphs: [
          "Նկարչուհի Արփինե Բարոյանի հերոսները խոսում են «հոգու լեզվով»։ Նրանք ստեղծագործ են, երազկոտ, սիրում են բնությունն ու գույների աշխարհը։ Media M.am-ի հետ զրույցում երիտասարդ նկարչուհին խոսել է իր նկարների, նախընտրած ժանրի և ցուցահանդեսների մասին։",
          "— Բարև Ձեզ։ Արփինե, քանի՞ տարեկանից եք սկսել նկարել։ Որտե՞ղ եք սովորել։",
          "—Բարև Ձեզ։ Նկարել սկսել եմ մանկուց։ Դպրոցում իմ սիրելի առարկան նկարչությունն էր։ Հիշում եմ՝ հորեղբորս նվիրած առաջին մատիտները և թղթերը օրս վերածել էին տոնի։ Այդ ժամանակ էլ որոշեցի, որ կդառնամ նկարչուհի կամ գիտնական։ Արվեստի դպրոցում սովորելուց և կիսատ թողնելուց հետո տարիներ անց՝ եղբորս խորհրդով կրկին վերադարձա նկարչությանը։",
          "Սովորել եմ Ճարտարապետության և շինարարության Հայաստանի ազգային համալսարանի դիզայնի ֆակուլտետում։ Ուզում եմ նշել նաև Թումո ստեղծարար տեխնոլոգիաների կենտրոնի մասին։ Այն ինձ լայն հնարավորություններ տվեց՝ փորձարկելու տարբեր տեխնիկաներ, սովորելու համակարգչային ծրագրեր, լուսանկարչություն, կինոարվեստ և անիմացիա։",
          "Սակայն, անկախ նրանից, թե որտեղ ենք սովորում, կարծում եմ, որ իրական առաջընթաց լինում է այն դեպքում, երբ ամեն օր աշխատում ենք մեր հմտությունների զարգացման վրա։",
          "—Ձեր աշխատանքներում գերակշռում են երևանյան թեմատիկայով նկարները։ Ինչպե՞ս է ծնվել գաղափարը։ Ովքե՞ր են Ձեր հերոսները։",
          "—Ապրելով Երևանում՝ չեմ կարող չնկարել այն։ Ուզում եմ, որ մեր քաղաքն ունենա տարբերվող իլյուստրացիաներ։ Իմ հերոսները մարդիկ են, ովքեր իրենց արվեստով կարողանում են խոսել հոգու լեզվով։",
          "Մարդիկ են, որ ունեն իրենց ճանապարհը գտնելու և դրանով քայլելու համարձակություն։ Նրանք ստեղծագործ են, հետևողական իրենց գաղափարների մեջ։",
          "—2023 թվականից համարվում եք Նկարիչների միության անդամ։ Պարտավորեցնո՞ղ է։",
          "—Այո, անկեղծ ասած՝ պարտավորեցնող է։ Երբ մտածում եմ, որ միության անդամներից շատերը մեծ փորձ ունեցող նկարիչներ են, ովքեր ունեն կայուն ոճ և տարիների փորձ, հասկանում եմ, որ ես դեռ փնտրտուքների ու փորձարկումների փուլում եմ։ Միության ամենամյա ցուցահանդեսներին ձգտում եմ պատրաստվել լրջորեն՝ ներկայացնելով հետաքրքիր ու ինքնատիպ աշխատանքներ։",
          "—Ձեր ստեղծագործություններում ունեք Վահան Տերյանին և «Գոշավանք» վանական համալիրին նվիրված աշխատանքներ։ Ինչպե՞ս ծնվեց գաղափարը։ Արդյո՞ք այն կլինի շարունակական։",
          "—Վահան Տերյանին նվիրված աշխատանքը պատվեր էր՝ ստեղծված «Ձմռան գիշեր» բանաստեղծության հիման վրա։ Երաժշտությունը գրել է Գեղամ Մարգարյանը, որի հետ արդեն մեկ տարի է աշխատում ենք իր տարբեր երգերի անիմացիաների վրա։",
          "«Գոշավանք» թվային աշխատանքը մի փոքր անձնական է։ Գոշավանքը գտնվում է Դիլիջանում՝ մի վայրում, որն առանձնահատուկ է ինձ համար։ Վանքը ոչ միայն հայկական ճարտարապետության գոհարներից է, այլև մի վայր է, որտեղից ժամանակին տարածվել է դպրություն ու արվեստ։ Այն եղել է հսկա մշակութային օջախ, ինչը շատ ոգևորիչ է։ Ամեն անգամ այնտեղ լինելով ես նորովի եմ բացահայտում վանքի կախարդական մթնոլորտը, քարերի պատմությունը։",
          "Հայկական մշակութային ժառանգությունն ինձ համար անսպառ թեմա է։ Անշուշտ, հայկական թեմատիկայով պատկերներ դեռ կլինեն իմ ստեղծագործական էջերում։",
          "—Խոսենք, Ձեր «Գարնանային սալոն 2024» և «Ծառապատում» ցուցահանդեսների մասին։ Ի՞նչ եք փորձել փոխանցել նկարների միջոցով։ Ինչու՞ «Ծառապատում»։",
          "— «Գարնանային սալոն» ցուցահանդեսին ներկայացրել եմ «Ծառապատում» շարքի նկարներից, որից հետո կազմակերպվեց անհատական ցուցահանդես նույն անվամբ։",
          "Այս շարքում գերակշռում էին բնության պատկերները՝ հատկապես ծառերը։ Վերջին շրջանում ծառահատումները շատացել են։ Իմ նկարներում ծառերը հիմնականում ներկայացված են անտերև ու մռայլ՝ ասես նեղացած մարդկանցից։ Այնուամենայնիվ, կա հույս, որ զանգվածային ծառահատումները կնվազեն, և կտնկվեն նոր «կյանքեր»։",
          "Ցուցահանդեսը նպատակ ուներ սթափեցնել մարդկանց՝ հիշեցնելու բնության ու ծառերի պահպանության կարևորության մասին։ «Ծառապատում» անվանումը կարող ենք բացատրել երկու ձևով․ առաջինը՝ որպես ծառերի մասին պատմություններ, երկրորդը՝ որպես ծառերի տնկում։",
        ],
        // her file's own mark: an ASCII backtick where the Armenian comma (՝)
        // is meant — set verbatim, as every line here is, not normalised
        // (it had been, since round 2; restored 2026-10-02 — a question for
        // her). Her last line before the credit, «#մաս_երկրորդ» — the tag of
        // the post's second part — is not page copy and is left off: hers to
        // decide too.
        credit: "Հարցազրույցը` media_m.am",
      },
    },
    {
      id: "akn-eye",
      // the date is her folder's («25.01.2025 akn»); the text file has none
      when: "25.01.2025 · AKN EYE · ARTIST PAGE",
      title: "ARPINE ON AKN EYE",
      body: [
        "Arpine is an artist and illustrator based in Armenia, whose creative journey began with a strong foundation in graphic design. Over the years, her artistic focus has evolved, embracing the world of illustration with a deep connection to both the natural world and the fantastical realms of her imagination.",
        "Her journey into the visual arts started during her university years at the Armenian University of Architecture and Construction and TUMO, where she honed her skills in design techniques and developed a unique visual language. Arpine has had two solo exhibitions and is also a member of the Artists' Union in Armenia.",
        "Her diverse skill set includes not only illustration and character design but also graphic design and branding, allowing her to bring a unique perspective to every project she undertakes.",
        "Arpine is also the creative force behind her own growing brand, ArpenArt, where her vision continues to evolve, and her artistic voice resonates across various mediums.",
      ],
      // «Աչքի նկարները ստեղ պետք ա լինեին»: her holding the eye, then its
      // three renders — and they are in no other story
      photos: ["akn-photo-01", "akn-final-03", "akn-final-05", "akn-final-06"],
      link: { label: "See the page on akneye.com", href: "https://www.akneye.com/artists/arpine-baroyan" },
    },
    {
      id: "music-2024",
      when: "2024–2025",
      // her text has NO title line: this is its first line, AS SHE WROTE IT —
      // sentence case (open point for her). The other ten are capitals in her
      // own files; the capitals on the page are stories.css's text-transform,
      // so this heading matches them while the reader's name for the rail, the
      // aria-labels and the JSON-LD headline keep her words (2026-10-05 — it
      // had been retyped in capitals here, which changed her line)
      title: "An animated illustration project inspired by Armenian music",
      body: [
        "For this project, Arpen Art created a series of colorful animated illustrations, transforming music into a visual world of movement, characters, color and emotion.",
        "The project brought together artists from different parts of the Armenian diaspora. The music for the songs was created by Gegham Margaryan, based in Boston, USA, while the main vocalist and performer, Rafael Hovhannisyan, is based in Los Angeles, USA.",
        "For me, this was a particularly exciting project — a collaboration where music and illustration come together to create something alive, playful and full of color.",
        "🎵 Listen to the songs and watch the animated illustrations:",
      ],
      photos: ["music-5659", "music-monument"],
      film: {
        src: "/stories/film-music.mp4",
        poster: "/stories/film-music.webp",
        label: "One of the animated illustrations from the project",
        loop: true,
      },
      // her line reads «YouTube playlist →https://…» — her words are the
      // label, her address the link
      link: { label: "YouTube playlist", href: "https://www.youtube.com/watch?v=NVS0Krzt4c8&list=PL8-0aaPsjsLWHDBUbZY49NnqapKo2t4ZT" },
    },
    {
      id: "tsarapatum-2024",
      when: "29.07.2024 · YEREVAN · NAREKATSI ART INSTITUTE",
      title: "TSARAPATUM — STORIES OF TREES",
      body: [
        "In July 2024, I presented my solo exhibition “Tsarapatum” at the Narekatsi Art Institute in Yerevan.",
        "The entire series was dedicated to trees — their forms, rhythms and quiet presence. For me, trees became more than a subject to draw. They became symbols of growth, memory, roots, time and connection.",
        "The title “Tsarapatum” was deeply symbolic, reflecting the idea of looking at life through the language of trees — grounded in one place, yet constantly reaching, changing and growing.",
        "This exhibition was a personal exploration of nature and emotion, bringing together a series of works connected by one simple but powerful image: the tree.",
        "A story about roots, growth and everything that quietly lives within us.",
      ],
      // her «29-07-2024 ծառապատում» folder: the poster, her at the show, the
      // opening, the five framed tree drawings, the visitors
      photos: [
        "tsarapatum-6483",
        "tsarapatum-6979",
        "tsarapatum-7108",
        "tsarapatum-a",
        "tsarapatum-b",
        "tsarapatum-c",
        "tsarapatum-d",
        "tsarapatum-demq",
        "tsarapatum-7151",
        "tsarapatum-7154",
        "tsarapatum-7155",
        "tsarapatum-7156",
        "tsarapatum-7157",
      ],
      film: {
        src: "/stories/film-tsarapatum.mp4",
        poster: "/stories/film-tsarapatum.webp",
        label: "Television feature on the Tsarapatum exhibition, Narekatsi Art Institute, 2024 — in Armenian",
      },
    },
    {
      id: "artists-union-2023",
      when: "05.12.2023 · YEREVAN, ARMENIA",
      title: "A NEW CHAPTER IN MY ARTISTIC JOURNEY",
      body: [
        "In December 2023, I became a member of the Artists’ Union of Armenia — an institution with a long history at the heart of Armenia’s artistic life.",
        "Established in 1932, the Artists’ Union has brought together generations of Armenian artists and continues to support artistic development, exhibitions, cultural exchange and the professional community.",
        "Becoming a member was a meaningful step in my own artistic journey — a connection to the wider community of Armenian artists and to a tradition that continues to evolve with every new generation.",
        "Proud to be part of it since December 5, 2023.",
      ],
      // her «05-12-2023 միություն» folder: the Union's building at the door
      // and from the square, her beside the framed drawings, three works.
      // shared-01 and shared-1u are the two files this folder and the
      // first-solo folder both hold, byte for byte — stored once
      photos: ["union-building", "union-b148952023", "union-6503", "shared-01", "shared-1u", "union-9745"],
    },
    {
      id: "first-solo-2022",
      when: "22.10.2022 · YEREVAN · ARTISTS’ UNION OF ARMENIA",
      title: "A JOURNEY THROUGH ILLUSIONS",
      body: [
        "In October 2022, I presented my first solo exhibition in Yerevan at the Artists’ Union of Armenia.",
        "Titled “A Journey Through Illustrations,” the exhibition brought together works from different moments of my creative journey — a collection of images, ideas and stories that marked an important beginning for me as an artist.",
        "This exhibition holds a very special place in my story. It was my first solo show, the first time I presented my work as a complete artistic journey, and a moment that gave me the confidence to continue exploring illustration as my own visual language.",
        "The beginning of a journey that continues to this day.",
      ],
      // her «25-10-2022 1-ին» folder: the poster, two photographs from the
      // opening, five works (the last two shared with the union folder)
      photos: ["first-poster", "first-dsc06834", "first-dsc06735", "first-mg-0025", "first-mg-0760", "first-net-002", "shared-01", "shared-1u"],
      film: {
        src: "/stories/film-union.mp4",
        poster: "/stories/film-union.webp",
        label: "Television feature “Arpine Baroyan’s mysterious world”, at the Artists’ Union of Armenia — in Armenian",
      },
    },
  ] satisfies Story[],
};

export const lookbooks: Record<string, Lookbook> = {
  totes: {
    title: "THE WHOLE SERIES, OVER ONE SHOULDER",
    copy:
      "Natural cotton, the stamp grid printed large enough to read across a street. Photographed around Yerevan and up in the mountains.",
    caption: "Natural cotton · printed in Yerevan",
    alt: "Natural cotton tote printed with Arpine Baroyan's Armenia stamp grid, carried outdoors",
    order: ["03", "04", "01", "08", "07", "02", "09", "05", "06"],
  },
};
