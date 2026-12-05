// THE SHOP'S REAL DATA, read from the code and JSON the site already uses and
// shaped like the tables. Nothing is typed here twice: a new magnet in
// lib/products.json is a new product here.
//
// A row in products.json is a PICTURE, not always a product: twelve scarf
// photographs show three designs, eighteen sticker photographs show six
// sheets, and the tote bags' nine are lifestyle photographs of four bags.
//
// Rows name each other by natural keys ("magnets/12"), never by database ids,
// so the same shape can be read back from the database and compared.

import { existsSync } from "node:fs";
import { join } from "node:path";
import artworksJson from "../lib/artworks.json";
import {
  categories,
  delivery,
  ETERNAL,
  eternalKinds,
  isCollection,
  isSoldOut,
  ownItemMedia,
  ownItemWord,
  priceList,
  scarfDesigns,
  stickerSheets,
  stockists,
  towns,
  withheldArt,
  type Category,
  type EternalKind,
} from "../lib/content";
import { nameable } from "../lib/lineIds";
import { orderLine } from "../lib/lineRules";
import productsJson from "../lib/products.json";
import { artXs } from "../lib/thumbs";
import type {
  CategoryStatus,
  ImageRole,
  ImageSize,
  ItemStatus,
  PriceMode,
  StockMode,
} from "./generated/enums";

export type CategoryRow = {
  slug: string;
  name: string;
  status: CategoryStatus;
  optionLabel: string | null;
  basePrice: number | null;
  sort: number;
};
export type ArtworkRow = { id: string; title: string | null; description: string | null };
export type ProductRow = {
  categorySlug: string;
  code: string;
  kind: string | null;
  name: string | null;
  artworkId: string | null;
  status: ItemStatus;
  sort: number;
};
export type VariantRow = {
  /** the product's code; its category is categorySlug */
  productCode: string;
  categorySlug: string;
  sku: string;
  optionValue: string;
  cartArt: string;
  cartVariant: string;
  priceMode: PriceMode;
  price: number | null;
  stockMode: StockMode;
  soldOut: boolean;
  status: ItemStatus;
};
export type ImageRow = {
  key: string;
  /** exactly one of these three */
  categorySlug: string | null;
  product: string | null;
  artworkId: string | null;
  role: ImageRole;
  averageColor: string | null;
  hasAlpha: boolean | null;
  sort: number;
};
export type ImageFileRow = {
  image: string;
  size: ImageSize;
  path: string;
  width: number | null;
  height: number | null;
};
export type DeliveryRow = {
  id: string;
  label: string;
  eta: string;
  price: number;
  priceConfirmed: boolean;
  needsAddress: boolean;
  active: boolean;
  sort: number;
};
export type TownRow = {
  id: string;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
  sort: number;
};
export type StockistRow = {
  id: string;
  townId: string;
  name: string;
  addressHy: string;
  address: string;
  latitude: number;
  longitude: number;
  pinIsApproximate: boolean;
  logoPath: string | null;
  logoForDark: boolean;
  phone: string | null;
  hours: string | null;
  active: boolean;
  sort: number;
};

export type ShopData = {
  categories: CategoryRow[];
  artworks: ArtworkRow[];
  products: ProductRow[];
  variants: VariantRow[];
  images: ImageRow[];
  imageFiles: ImageFileRow[];
  deliveryOptions: DeliveryRow[];
  towns: TownRow[];
  stockists: StockistRow[];
};

/** What names one row of each table. */
export const keyOf: { [T in keyof ShopData]: (row: ShopData[T][number]) => string } = {
  categories: (r) => r.slug,
  artworks: (r) => r.id,
  products: (r) => productKey(r.categorySlug, r.code),
  variants: (r) => `${productKey(r.categorySlug, r.productCode)}[${r.optionValue}]`,
  images: (r) => r.key,
  imageFiles: (r) => `${r.image}:${r.size}`,
  deliveryOptions: (r) => r.id,
  towns: (r) => r.id,
  stockists: (r) => r.id,
};

export const productKey = (categorySlug: string, code: string) => `${categorySlug}/${code}`;

/** THE EXPECTED COUNTS. A changed catalogue stops the import here until
 *  someone has looked at it and updated these. */
const EXPECTED: Partial<Record<keyof ShopData, number>> = {
  categories: 15,
  artworks: 57,
  products: 222,
  variants: 225,
  images: 431,
  deliveryOptions: 4,
  towns: 3,
  stockists: 7,
};

type Picture = {
  src: string;
  thumb?: string;
  md?: string;
  w?: number;
  h?: number;
  thumbW?: number;
  avg?: string;
  alpha?: boolean;
};
/** a second view with its own sizes: a poster's wall, a runner's strip */
type View = { src: string; md?: string; sm?: string; w: number; h: number; mdW?: number; smW?: number; avg?: string };
type Photo = Picture & {
  id: string;
  kind?: EternalKind;
  worn?: string;
  wornThumb?: string;
  wall?: View;
  strip?: View;
  back?: Picture;
};
type Art = Picture & {
  id: string;
  text?: string;
  lg?: string;
  lgW?: number;
  lgH?: number;
  back?: string;
  mock?: string;
  mockW?: number;
  mockH?: number;
};

const rolls = productsJson as unknown as Record<string, Photo[]>;
const artworks = artworksJson as unknown as Art[];

/** rolls of products.json that show nothing the shop sells */
const NOT_SHOP = new Set(["about"]);

/** the postcards' two formats, as content.ts spells them */
const POSTCARD_SINGLE = "Single card";
const POSTCARD_SET = "Full series set";

function must<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`The shop data has no ${what}.`);
  return value;
}

export function readShopData(root: string): ShopData {
  const data: ShopData = {
    categories: [],
    artworks: [],
    products: [],
    variants: [],
    images: [],
    imageFiles: [],
    deliveryOptions: [],
    towns: [],
    stockists: [],
  };

  // ---- categories ---------------------------------------------------------
  for (const c of categories) {
    data.categories.push({
      slug: c.slug,
      name: c.name,
      status: c.status,
      // a collection's "variant" is the kind of piece, which is not a choice
      optionLabel: isCollection(c) ? null : (c.variants?.label ?? null),
      // a "soon" line's price in content.ts is a placeholder
      basePrice: c.status === "soon" ? null : c.from,
      sort: data.categories.length,
    });
  }
  // on Arpine's price list, with no items or page yet
  for (const [slug, item] of Object.entries(priceList)) {
    data.categories.push({
      slug,
      name: item.name,
      status: "hidden",
      optionLabel: null,
      basePrice: item.from,
      sort: data.categories.length,
    });
  }

  for (const a of artworks) {
    data.artworks.push({ id: a.id, title: null, description: a.text ?? null });
  }

  // ---- products and variants ----------------------------------------------
  const addProduct = (
    cat: Category,
    code: string,
    options: { value: string; cartArt: string; cartVariant: string }[],
    extra: Partial<Pick<ProductRow, "kind" | "name" | "artworkId">> = {},
  ) => {
    data.products.push({
      categorySlug: cat.slug,
      code,
      kind: extra.kind ?? null,
      name: extra.name ?? null,
      artworkId: extra.artworkId ?? null,
      status: "active",
      sort: data.products.filter((p) => p.categorySlug === cat.slug).length,
    });
    for (const o of options) {
      const own = cat.variants?.prices;
      const price = own && Object.hasOwn(own, o.cartVariant) ? own[o.cartVariant] : undefined;
      data.variants.push({
        productCode: code,
        categorySlug: cat.slug,
        sku: skuOf(cat.slug, code, options.length > 1 ? o.value : ""),
        optionValue: o.value,
        cartArt: o.cartArt,
        cartVariant: o.cartVariant,
        priceMode: price === undefined ? "category" : price === null ? "on_request" : "fixed",
        price: price ?? null,
        // the shop makes pieces after payment and has no stock counts
        stockMode: "made_to_order",
        soldOut: isSoldOut(cat.slug, o.cartArt || undefined, o.cartVariant || undefined),
        status: "active",
      });
    }
  };

  for (const cat of categories) {
    if (cat.status !== "open") continue;
    const offered = cat.variants?.options ?? [];

    if (cat.slug === "postcards") {
      if (offered.join() !== [POSTCARD_SINGLE, POSTCARD_SET].join()) {
        throw new Error("The postcard formats in content.ts changed; update prisma/shop-data.ts.");
      }
      const withheld = withheldArt[cat.slug] ?? [];
      for (const a of artworks) {
        if (withheld.includes(a.id)) continue;
        addProduct(cat, a.id, [{ value: POSTCARD_SINGLE, cartArt: a.id, cartVariant: POSTCARD_SINGLE }], {
          artworkId: a.id,
        });
      }
      // one product, although the page sends a picture's number with it
      addProduct(cat, "set", [{ value: POSTCARD_SET, cartArt: "", cartVariant: POSTCARD_SET }], {
        name: POSTCARD_SET,
      });
    } else if (cat.slug === "scarves") {
      for (const d of scarfDesigns.designs) {
        addProduct(
          cat,
          d.id,
          offered.map((style) => ({ value: style, cartArt: d.id, cartVariant: style })),
          { name: d.untitled ? null : d.name },
        );
      }
    } else if (cat.slug === "stickers") {
      for (const s of stickerSheets.sheets) {
        addProduct(cat, sheetCode(s.id), [{ value: "", cartArt: "", cartVariant: s.name }], { name: s.name });
      }
    } else if (cat.slug === ETERNAL) {
      for (const piece of rolls[cat.media]) {
        const kind = must(piece.kind, `kind for Armenia Eternal piece ${piece.id}`);
        addProduct(cat, piece.id, [{ value: "", cartArt: piece.id, cartVariant: eternalKinds[kind].one }], { kind });
      }
    } else if (ownItemWord[cat.slug] && offered.length === 0) {
      for (const item of rolls[ownItemMedia[cat.slug] ?? cat.media]) {
        addProduct(cat, item.id, [{ value: "", cartArt: item.id, cartVariant: "" }]);
      }
    } else {
      throw new Error(`prisma/shop-data.ts does not know how "${cat.slug}" is sold.`);
    }
  }

  // ---- pictures -----------------------------------------------------------
  type Owner = Pick<ImageRow, "categorySlug" | "product" | "artworkId">;
  const ofCategory = (slug: string): Owner => ({ categorySlug: slug, product: null, artworkId: null });
  const ofProduct = (slug: string, code: string): Owner => ({
    categorySlug: null,
    product: productKey(slug, code),
    artworkId: null,
  });

  const addImage = (
    key: string,
    owner: Owner,
    role: ImageRole,
    look: { avg?: string; alpha?: boolean },
    files: Omit<ImageFileRow, "image">[],
  ) => {
    const ownerKey = JSON.stringify(owner);
    data.images.push({
      key,
      ...owner,
      role,
      averageColor: look.avg ?? null,
      hasAlpha: look.alpha ?? null,
      sort: data.images.filter(
        (i) =>
          JSON.stringify({ categorySlug: i.categorySlug, product: i.product, artworkId: i.artworkId }) === ownerKey,
      ).length,
    });
    for (const f of files) data.imageFiles.push({ image: key, ...f });
  };
  const file = (size: ImageSize, path: string | undefined, width?: number, height?: number) =>
    path ? [{ size, path, width: width ?? null, height: height ?? null }] : [];
  const pictureFiles = (p: Picture) => [
    ...file("full", p.src, p.w, p.h),
    ...file("md", p.md),
    ...file("sm", p.thumb, p.thumbW),
  ];
  const viewFiles = (v: View) => [
    ...file("full", v.src, v.w, v.h),
    ...file("md", v.md, v.mdW),
    ...file("sm", v.sm, v.smW),
  ];

  /** who each photograph of a roll belongs to, and what it shows */
  const ownerOf = (roll: string): ((photo: Photo) => [Owner, ImageRole]) => {
    switch (roll) {
      case "scarves":
        return (photo) => {
          const design = scarfDesigns.designs.find((d) => d.shots.includes(photo.id));
          const { id, shots } = must(design, `scarf design for photograph ${photo.id}`);
          return [ofProduct("scarves", id), shots[0] === photo.id ? "main" : "gallery"];
        };
      case "stickers":
        return (photo) => {
          const sheet = stickerSheets.sheets.find((s) => s.shots.includes(photo.id));
          const { id, shots } = must(sheet, `sticker sheet for photograph ${photo.id}`);
          return [ofProduct("stickers", sheetCode(id)), shots[0] === photo.id ? "main" : "gallery"];
        };
      case "bookmarkBack":
        return () => [ofCategory("bookmarks"), "back"];
      case "eternalExtra":
        return () => [ofCategory(ETERNAL), "gallery"];
    }
    const sells = categories.find((c) => ownItemWord[c.slug] && (ownItemMedia[c.slug] ?? c.media) === roll);
    if (sells) return (photo) => [ofProduct(sells.slug, photo.id), "main"];
    const shows = categories.find((c) => c.media === roll);
    if (shows) return () => [ofCategory(shows.slug), "gallery"];
    throw new Error(`prisma/shop-data.ts does not know what the "${roll}" photographs show.`);
  };

  for (const [roll, photos] of Object.entries(rolls)) {
    if (NOT_SHOP.has(roll)) continue;
    const place = ownerOf(roll);
    for (const photo of photos) {
      const key = `${roll}/${photo.id}`;
      const [owner, role] = place(photo);
      addImage(key, owner, role, photo, pictureFiles(photo));
      if (photo.worn) {
        addImage(`${key}/worn`, owner, "worn", {}, [...file("full", photo.worn), ...file("sm", photo.wornThumb)]);
      }
      if (photo.wall) addImage(`${key}/wall`, owner, "wall", photo.wall, viewFiles(photo.wall));
      if (photo.strip) addImage(`${key}/strip`, owner, "strip", photo.strip, viewFiles(photo.strip));
      if (photo.back) addImage(`${key}/back`, owner, "back", photo.back, pictureFiles(photo.back));
      if (roll === "keychain") {
        // in no JSON: KeychainStage builds this address from the id
        addImage(`${key}/cutout`, owner, "cutout", {}, file("full", `/products/keychain-${photo.id}-art.webp`));
      }
    }
  }

  for (const a of artworks) {
    const owner: Owner = { categorySlug: null, product: null, artworkId: a.id };
    const xs = a.thumb ? artXs(a.thumb) : undefined;
    addImage(`art/${a.id}`, owner, "main", a, [
      ...pictureFiles(a),
      ...file("xs", xs === a.thumb ? undefined : xs, 240),
      // `lg` usually names the same file as `src`
      ...file("lg", a.lg === a.src ? undefined : a.lg, a.lgW, a.lgH),
    ]);
    if (a.back) addImage(`art/${a.id}/back`, owner, "back", {}, file("full", a.back));
    if (a.mock) addImage(`art/${a.id}/mock`, owner, "mockup", {}, file("full", a.mock, a.mockW, a.mockH));
  }

  // ---- delivery and shops -------------------------------------------------
  delivery.options.forEach((o, sort) => {
    data.deliveryOptions.push({
      id: o.id,
      label: o.label,
      eta: o.eta,
      price: o.price,
      // all four are placeholders (docs/QUESTIONS-FOR-ARPINE.md)
      priceConfirmed: false,
      needsAddress: o.address,
      active: true,
      sort,
    });
  });
  towns.forEach((t, sort) => {
    data.towns.push({ id: t.id, name: t.town, region: t.region, latitude: t.lat, longitude: t.lng, sort });
  });
  stockists.forEach((s, sort) => {
    if (s.lines.length) {
      throw new Error(`${s.shop} now lists what it sells; the database needs a table for that first.`);
    }
    data.stockists.push({
      id: s.id,
      townId: s.townId,
      name: s.shop,
      addressHy: s.addressAm,
      address: s.address,
      latitude: s.addressLat,
      longitude: s.addressLng,
      pinIsApproximate: s.approx ?? false,
      logoPath: s.logo ? `/stockists/${s.logo}.webp` : null,
      logoForDark: s.logoDark ?? false,
      phone: s.phone ?? null,
      hours: s.hours ?? null,
      active: true,
      sort,
    });
  });

  validate(data, root);
  return data;
}

const sheetCode = (id: string) => `sheet-${id.padStart(2, "0")}`;

/** "SCARVES-01-SILK-SQUARE" */
const skuOf = (...parts: string[]) =>
  parts
    .filter(Boolean)
    .join("-")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-");

/** Every problem at once, before anything is written. */
function validate(data: ShopData, root: string) {
  const problems: string[] = [];

  for (const table of Object.keys(EXPECTED) as (keyof ShopData)[]) {
    if (data[table].length !== EXPECTED[table]) {
      problems.push(`${table}: expected ${EXPECTED[table]} rows, found ${data[table].length}`);
    }
  }

  const repeated = (what: string, keys: string[]) => {
    const seen = new Set<string>();
    for (const k of keys) {
      if (seen.has(k)) problems.push(`${what}: "${k}" appears twice`);
      seen.add(k);
    }
  };
  for (const table of Object.keys(keyOf) as (keyof ShopData)[]) {
    repeated(table, (data[table] as never[]).map(keyOf[table] as (row: never) => string));
  }
  repeated("variant SKUs", data.variants.map((v) => v.sku));
  repeated("variant cart keys", data.variants.map((v) => [v.categorySlug, v.cartArt, v.cartVariant].join("|")));

  // the site's own rules must accept every variant exactly as it is stored
  for (const v of data.variants) {
    const line = orderLine(v.categorySlug, v.cartArt || null, v.cartVariant || null, nameable);
    if (!line || (line.art ?? "") !== v.cartArt || (line.variant ?? "") !== v.cartVariant) {
      problems.push(`${v.sku}: the order rules would not keep this line as it is`);
    }
  }

  const products = new Set(data.products.map(keyOf.products));
  const withVariants = new Set(data.variants.map((v) => productKey(v.categorySlug, v.productCode)));
  for (const p of products) if (!withVariants.has(p)) problems.push(`${p}: has no variant`);
  for (const i of data.images) {
    if (i.product && !products.has(i.product)) problems.push(`${i.key}: no product ${i.product}`);
  }

  const files = [...data.imageFiles.map((f) => f.path), ...data.stockists.flatMap((s) => s.logoPath ?? [])];
  for (const path of files) {
    if (!existsSync(join(root, "public", path))) problems.push(`${path}: not in public/`);
  }

  // a kind of picture this file does not know would otherwise be left out
  const taken = new Set(files);
  const shopRolls = Object.entries(rolls).filter(([roll]) => !NOT_SHOP.has(roll));
  for (const path of pathsIn([shopRolls, artworks])) {
    if (!taken.has(path)) problems.push(`${path}: is in the JSON but was not imported`);
  }

  if (problems.length) {
    throw new Error(`The shop data did not pass its checks:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  }
}

/** every public address anywhere inside a JSON value */
export function pathsIn(value: unknown): string[] {
  if (typeof value === "string") return /^\/\S+\.\w+$/.test(value) ? [value] : [];
  if (value && typeof value === "object") return Object.values(value).flatMap(pathsIn);
  return [];
}
