// ---------------------------------------------------------------------------
// T-SHIRTS + PUZZLES → /public/products + lib/products.json
// (client, change 6.pdf p14, 2026-12-14: «նոր էջ ունենք, մայկաներ» and
// «փազլներ … 80 հատանոց են», each with a Drive folder).
//
// T-shirts: 24 designs, two photographs each, in two folders numbered apart:
// a flat shot (t-shirt-white-01…24) and a worn one (1…25 PSD, no 21). The
// pairing is in the PICTURES, not the names — matched by the print's colours
// (E:/data/studies/arpenart-change6/build/tshirt-pair.mjs) and checked by eye
// on a sheet of the 24 prints side by side; it came out as one clean
// rotation, flat n ↔ worn n+4 (wrapping past the missing 21), which is
// written down here rather than re-guessed.
// Puzzles: her six pictures, in her folder's order.
//
//   node scripts/tshirts-puzzles.mjs [her-download-folder]
// ---------------------------------------------------------------------------
import { readFile, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = process.argv[2] ?? "E:/data/downloads/arpenart-change6";
const OUT = join(ROOT, "public", "products");
const MANIFEST = join(ROOT, "lib", "products.json");

const WORN_NO = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 23, 24, 25, 1, 2, 3, 4];
const wornFile = (n) => (n === 12 ? "12 JPG.jpg" : `${n} PSD.jpg`);
const PUZZLES = ["A6, 350g Postcard x 10-77.jpg", "IMG_3094.JPG", "Untitled-1-02.png", "Untitled-1-03.png", "Untitled-1-04.png", "Untitled-1-07.png"];

const avgOf = async (file) => {
  const { channels } = await sharp(file).stats();
  return "#" + channels.slice(0, 3).map((c) => Math.round(c.mean).toString(16).padStart(2, "0")).join("");
};
async function out(buf, name, width, q) {
  const file = join(OUT, name);
  await sharp(buf).rotate().resize(width, null, { withoutEnlargement: true }).webp({ quality: q }).toFile(file);
  return file;
}

const tshirts = [];
for (let i = 0; i < 24; i++) {
  const id = String(i + 1).padStart(2, "0");
  const flat = await readFile(join(SRC, "tshirt-a", `t-shirt-white-${id}.jpg`));
  const worn = await readFile(join(SRC, "tshirt-b", wornFile(WORN_NO[i])));
  const big = await out(flat, `tshirt-${id}.webp`, 1100, 80);
  await out(flat, `tshirt-${id}-sm.webp`, 560, 76);
  await out(worn, `tshirt-${id}-worn.webp`, 1400, 80);
  await out(worn, `tshirt-${id}-worn-sm.webp`, 700, 76);
  const m = await sharp(big).metadata();
  tshirts.push({
    id,
    src: `/products/tshirt-${id}.webp`,
    thumb: `/products/tshirt-${id}-sm.webp`,
    worn: `/products/tshirt-${id}-worn.webp`,
    wornThumb: `/products/tshirt-${id}-worn-sm.webp`,
    w: m.width,
    h: m.height,
    alpha: false,
    avg: await avgOf(big),
    her: { flat: `t-shirt-white-${id}.jpg`, worn: wornFile(WORN_NO[i]) },
  });
}

const puzzles = [];
for (const [i, f] of PUZZLES.entries()) {
  const id = String(i + 1).padStart(2, "0");
  const buf = await readFile(join(SRC, "puzzles", f));
  const big = await out(buf, `puzzle-${id}.webp`, 1100, 82);
  await out(buf, `puzzle-${id}-sm.webp`, 560, 78);
  const m = await sharp(big).metadata();
  puzzles.push({ id, src: `/products/puzzle-${id}.webp`, thumb: `/products/puzzle-${id}-sm.webp`, w: m.width, h: m.height, alpha: false, avg: await avgOf(big), her: f });
}

const manifest = JSON.parse(await readFile(MANIFEST, "utf8"));
manifest.tshirts = tshirts;
manifest.puzzles = puzzles;
await writeFile(MANIFEST, JSON.stringify(manifest, null, 1) + "\n");
console.log(`${tshirts.length} T-shirts (${tshirts[0].w}x${tshirts[0].h}), ${puzzles.length} puzzles (${puzzles[0].w}x${puzzles[0].h})`);
