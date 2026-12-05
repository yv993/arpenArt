// PUTS THE SHOP'S REAL DATA (shop-data.ts) INTO THE DATABASE.
//
//   npm run db:seed    adds what is missing
//   npm run db:check   changes nothing; exits 1 if the two differ
//
// The import NEVER overwrites a value, so an edit made in the admin page is
// safe. It reports every difference and leaves the decision to a person. A
// deleted row would come back on the next run: hide or archive it instead.
//
// It is one transaction under a lock, so it happens completely or not at all,
// and two runs cannot overlap. It writes no orders, customers or messages.

import { PrismaPg } from "@prisma/adapter-pg";
import { databaseUrl, describeDatabase, UnsafeDatabase } from "./db-url";
import { Prisma, PrismaClient } from "./generated/client";
import { keyOf, productKey, readShopData, type ShopData } from "./shop-data";

type Db = Prisma.TransactionClient;
type Table = keyof ShopData;
type Row = Record<string, unknown>;

const TABLES = Object.keys(keyOf) as Table[];
/** any fixed number: it only has to be the same in every run */
const IMPORT_LOCK = 728_104;
/** at most this many differences are printed */
const MAX_SHOWN = 40;

/** The database's rows in the same shape as readShopData's. */
async function readDatabase(db: Db): Promise<ShopData> {
  // one at a time: a transaction has one connection
  const categories = await db.category.findMany({ omit: { updatedAt: true } });
  const artworks = await db.artwork.findMany();
  const products = await db.product.findMany({ omit: { updatedAt: true } });
  const variants = await db.variant.findMany({ omit: { updatedAt: true, stockQty: true } });
  const images = await db.image.findMany();
  const imageFiles = await db.imageFile.findMany();
  const deliveryOptions = await db.deliveryOption.findMany({ omit: { updatedAt: true } });
  const towns = await db.town.findMany();
  const stockists = await db.stockist.findMany({ omit: { updatedAt: true } });

  const productById = new Map(products.map((p) => [p.id, p]));
  const imageById = new Map(images.map((i) => [i.id, i.key]));
  const point = <T extends { latitude: Prisma.Decimal; longitude: Prisma.Decimal }>(row: T) => ({
    ...row,
    latitude: row.latitude.toNumber(),
    longitude: row.longitude.toNumber(),
  });

  return {
    categories,
    artworks,
    products: products.map(({ id: _id, ...p }) => p),
    variants: variants.map(({ id: _id, productId, ...v }) => ({
      ...v,
      productCode: productById.get(productId)!.code,
    })),
    images: images.map(({ id: _id, productId, ...i }) => {
      const product = productId === null ? null : productById.get(productId)!;
      return { ...i, product: product && productKey(product.categorySlug, product.code) };
    }),
    imageFiles: imageFiles.map(({ imageId, ...f }) => ({ ...f, image: imageById.get(imageId)! })),
    deliveryOptions,
    towns: towns.map(point),
    stockists: stockists.map(point),
  };
}

type Differences = {
  /** in the project, not in the database */
  missing: string[];
  /** in both, with different values */
  changed: string[];
  /** in the database, not in the project */
  extra: string[];
};

const keyed = (data: ShopData, table: Table) =>
  new Map((data[table] as Row[]).map((row) => [(keyOf[table] as (r: Row) => string)(row), row]));

function compare(project: ShopData, database: ShopData): Differences {
  const found: Differences = { missing: [], changed: [], extra: [] };
  for (const table of TABLES) {
    const ours = keyed(project, table);
    const theirs = keyed(database, table);
    for (const [key, row] of ours) {
      const saved = theirs.get(key);
      if (!saved) {
        found.missing.push(`${table} ${key}`);
        continue;
      }
      for (const field of Object.keys(row)) {
        if (row[field] !== saved[field]) {
          found.changed.push(
            `${table} ${key} ${field}: project ${JSON.stringify(row[field])}, database ${JSON.stringify(saved[field])}`,
          );
        }
      }
    }
    for (const key of theirs.keys()) if (!ours.has(key)) found.extra.push(`${table} ${key}`);
  }
  return found;
}

/** A saved product, variant or picture that now means another thing is not an
 *  edit to keep: carts and pages would reach the wrong item, and new variants
 *  and pictures would be added under it. */
function refuseConflicts(project: ShopData, database: ShopData) {
  const identity: Partial<Record<Table, string[]>> = {
    products: ["artworkId", "kind"],
    variants: ["sku", "cartArt", "cartVariant"],
    images: ["categorySlug", "product", "artworkId"],
  };
  const conflicts: string[] = [];
  for (const [table, fields] of Object.entries(identity) as [Table, string[]][]) {
    const saved = keyed(database, table);
    for (const [key, row] of keyed(project, table)) {
      const other = saved.get(key);
      if (other && fields.some((f) => row[f] !== other[f])) conflicts.push(`${table} ${key}`);
    }
  }
  if (conflicts.length) {
    throw new Error(`These now mean something else in the database, so nothing was imported:\n${list(conflicts)}`);
  }
}

/** Adds the missing rows, parents first. Plain inserts, on purpose: a key
 *  already used by another row must stop the import, not be skipped. */
async function addMissing(db: Db, project: ShopData, database: ShopData): Promise<Record<Table, number>> {
  const missing = <T extends Table>(table: T): ShopData[T] => {
    const saved = keyed(database, table);
    const name = keyOf[table] as (row: ShopData[T][number]) => string;
    return (project[table] as ShopData[T][number][]).filter((row) => !saved.has(name(row))) as ShopData[T];
  };

  const added = {} as Record<Table, number>;
  added.categories = (await db.category.createMany({ data: missing("categories") })).count;
  added.artworks = (await db.artwork.createMany({ data: missing("artworks") })).count;
  added.products = (await db.product.createMany({ data: missing("products") })).count;

  const products = await db.product.findMany({ select: { id: true, categorySlug: true, code: true } });
  const productId = new Map(products.map((p) => [productKey(p.categorySlug, p.code), p.id]));

  added.variants = (
    await db.variant.createMany({
      data: missing("variants").map(({ productCode, ...v }) => ({
        ...v,
        productId: productId.get(productKey(v.categorySlug, productCode))!,
      })),
    })
  ).count;
  added.images = (
    await db.image.createMany({
      data: missing("images").map(({ product, ...i }) => ({
        ...i,
        productId: product === null ? null : productId.get(product)!,
      })),
    })
  ).count;

  const images = await db.image.findMany({ select: { id: true, key: true } });
  const imageId = new Map(images.map((i) => [i.key, i.id]));

  added.imageFiles = (
    await db.imageFile.createMany({
      data: missing("imageFiles").map(({ image, ...f }) => ({ ...f, imageId: imageId.get(image)! })),
    })
  ).count;
  added.deliveryOptions = (await db.deliveryOption.createMany({ data: missing("deliveryOptions") })).count;
  added.towns = (await db.town.createMany({ data: missing("towns") })).count;
  added.stockists = (await db.stockist.createMany({ data: missing("stockists") })).count;
  return added;
}

const list = (lines: string[]) =>
  [
    ...lines.slice(0, MAX_SHOWN).map((l) => `  - ${l}`),
    ...(lines.length > MAX_SHOWN ? [`  … and ${lines.length - MAX_SHOWN} more`] : []),
  ].join("\n");

function report({ missing, changed, extra }: Differences) {
  if (missing.length) console.log(`\nOnly in the project (${missing.length}):\n${list(missing)}`);
  if (changed.length) console.log(`\nDifferent values (${changed.length}), not overwritten:\n${list(changed)}`);
  if (extra.length) console.log(`\nOnly in the database (${extra.length}):\n${list(extra)}`);
  const total = missing.length + changed.length + extra.length;
  if (!total) console.log("\nThe project and the database match.");
  return total;
}

async function main() {
  const args = process.argv.slice(2);
  const checkOnly = args.length === 1 && args[0] === "--check";
  if (args.length && !checkOnly) throw new Error("The only option is --check.");

  const connectionString = databaseUrl(checkOnly ? "check" : "seed");
  if (!connectionString) throw new Error("DATABASE_URL is not set. See prisma/README.md.");

  const project = readShopData(process.cwd());
  console.log(`${checkOnly ? "Checking" : "Importing into"} ${describeDatabase(connectionString)}`);

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    if (checkOnly) {
      // one snapshot, so an edit made meanwhile cannot look like a difference
      const database = await prisma.$transaction((tx) => readDatabase(tx), {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        timeout: 60_000,
      });
      if (report(compare(project, database))) process.exitCode = 1;
      return;
    }

    const { added, after } = await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${IMPORT_LOCK})`;
        const before = await readDatabase(tx);
        refuseConflicts(project, before);
        const added = await addMissing(tx, project, before);
        const after = compare(project, await readDatabase(tx));
        if (after.missing.length) throw new Error(`Some rows were not saved:\n${list(after.missing)}`);
        return { added, after };
      },
      { maxWait: 15_000, timeout: 60_000 },
    );
    console.table(Object.fromEntries(TABLES.map((t) => [t, { added: added[t], total: project[t].length }])));
    report(after);
  } finally {
    await prisma.$disconnect();
  }
}

const HINTS: Record<string, string> = {
  P1000: "the user name or password was refused",
  P1001: "the database could not be reached: is it running, and is the address right?",
  P2021: "a table is missing: run npm run db:migrate first",
  P2002: "a row with the same key already exists",
  ECONNREFUSED: "nothing answered at that address: is the database running?",
  ENOTFOUND: "the host name was not found",
  ETIMEDOUT: "the database did not answer in time",
  "28P01": "the user name or password was refused",
  "3D000": "that database does not exist",
};

/** A code such as P2021 or ECONNREFUSED, from the error or its causes. Codes
 *  only, never a message: a driver's message can quote the address. */
function errorCode(error: unknown): string | undefined {
  for (let e = error, depth = 0; e && typeof e === "object" && depth < 5; depth++) {
    const code = (e as { code?: unknown }).code ?? (e as { cause?: { originalCode?: unknown } }).cause?.originalCode;
    if (typeof code === "string" && /^[A-Z0-9_]{2,20}$/.test(code)) return code;
    e = (e as { cause?: unknown }).cause;
  }
  return undefined;
}

main().catch((error: unknown) => {
  if (error instanceof UnsafeDatabase || (error instanceof Error && error.constructor === Error)) {
    console.error(error.message);
  } else {
    const code = errorCode(error);
    const what = process.argv.includes("--check") ? "The check failed. It changes nothing." : "The import failed. Nothing was saved.";
    const name = error instanceof Error ? error.name : "unknown error";
    console.error(`${what} (${code ?? name}${code && HINTS[code] ? `: ${HINTS[code]}` : ""})`);
  }
  process.exitCode = 1;
});
