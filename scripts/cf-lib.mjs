// WHAT scripts/cf-build.mjs AND scripts/media.mjs SHARE: where the Worker's
// settings are, which files of /public go to R2, and the name each one has
// there. Read docs/CLOUDFLARE.md first.
//
// A FILE'S NAME IN R2 CARRIES A FINGERPRINT OF ITS CONTENT:
// public/studio/film-01.mp4 is studio/film-01.<12 hex>.mp4. A changed file is
// a new name, so the Worker can never send yesterday's film under today's
// address, and an older deploy (a rollback) still finds the files it was
// built with. Nothing here ever deletes an object.
import { createHash } from "node:crypto";
import { createReadStream, existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const PUBLIC = join(ROOT, "public");

// What R2 stores and the type it is sent with. Any other file in these
// folders (stockists/README.md) is not uploaded: the Worker serves it from
// the deploy, as before.
export const TYPES = {
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webm": "video/webm",
  ".webp": "image/webp",
};

/** wrangler.jsonc, read the way wrangler reads it: comments and trailing
 *  commas allowed. Only the characters outside strings are touched. */
export function readWrangler() {
  const text = readFileSync(join(ROOT, "wrangler.jsonc"), "utf8");
  const strip = (src, drop) => {
    let out = "";
    for (let i = 0; i < src.length; ) {
      if (src[i] === '"') {
        let j = i + 1;
        while (j < src.length && src[j] !== '"') j += src[j] === "\\" ? 2 : 1;
        out += src.slice(i, j + 1);
        i = j + 1;
        continue;
      }
      const skip = drop(src, i);
      if (skip) {
        i = skip;
        continue;
      }
      out += src[i++];
    }
    return out;
  };
  const noComments = strip(text, (s, i) => {
    if (s[i] === "/" && s[i + 1] === "/") {
      const end = s.indexOf("\n", i);
      return end < 0 ? s.length : end;
    }
    if (s[i] === "/" && s[i + 1] === "*") {
      const end = s.indexOf("*/", i + 2);
      return end < 0 ? s.length : end + 2;
    }
    return 0;
  });
  const noTrailingCommas = strip(noComments, (s, i) => (s[i] === "," && /^\s*[}\]]/.test(s.slice(i + 1)) ? i + 1 : 0));
  return JSON.parse(noTrailingCommas);
}

/** The R2 bucket bound as MEDIA. */
export function mediaBucket(wrangler = readWrangler()) {
  const bucket = (wrangler.r2_buckets ?? []).find((b) => b.binding === "MEDIA")?.bucket_name;
  if (!bucket) throw new Error("wrangler.jsonc has no R2 bucket with the binding MEDIA");
  return bucket;
}

/** The folders of /public the Worker serves, from `run_worker_first` in
 *  wrangler.jsonc, checked against /public itself: a folder missing from
 *  that list would be answered by Cloudflare's file hosting, which cannot
 *  send part of a file. */
export function mediaFolders(wrangler = readWrangler()) {
  const rules = wrangler.assets?.run_worker_first;
  if (!Array.isArray(rules)) throw new Error("wrangler.jsonc: assets.run_worker_first must list the folders of /public");
  const folders = rules.map((rule) => {
    const m = /^\/([a-z0-9-]+)\/\*$/.exec(rule);
    if (!m) throw new Error(`wrangler.jsonc: run_worker_first rule ${JSON.stringify(rule)} is not "/<folder>/*"`);
    return m[1];
  });
  const onDisk = readdirSync(PUBLIC, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
  const unlisted = onDisk.filter((d) => !folders.includes(d));
  const missing = folders.filter((d) => !onDisk.includes(d));
  if (unlisted.length || missing.length) {
    throw new Error(
      [
        "wrangler.jsonc assets.run_worker_first and the folders of /public disagree.",
        unlisted.length ? `  In /public but not listed: ${unlisted.join(", ")} (add "/<folder>/*")` : "",
        missing.length ? `  Listed but not in /public: ${missing.join(", ")}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }
  return folders;
}

/** Every file under the given folders, as a path relative to /public with
 *  forward slashes ("studio/film-01.mp4"), sorted. Dotfiles are skipped. */
export function filesIn(folders) {
  const out = [];
  const walk = (dir) => {
    for (const d of readdirSync(dir, { withFileTypes: true })) {
      if (d.name.startsWith(".")) continue;
      const abs = join(dir, d.name);
      if (d.isDirectory()) walk(abs);
      else if (d.isFile()) out.push(relative(PUBLIC, abs).split(sep).join("/"));
    }
  };
  for (const f of folders) walk(join(PUBLIC, f));
  return out.sort();
}

export const typeOf = (path) => TYPES[extname(path).toLowerCase()] ?? null;

/** The file's name in R2: its path with the first 12 hex digits of its
 *  SHA-256 before the extension. */
export async function keyOf(path) {
  const hash = createHash("sha256");
  await new Promise((resolve, reject) =>
    createReadStream(join(PUBLIC, path)).on("data", (c) => hash.update(c)).on("end", resolve).on("error", reject),
  );
  const ext = extname(path);
  return `${path.slice(0, path.length - ext.length)}.${hash.digest("hex").slice(0, 12)}${ext}`;
}

/** Every file R2 should hold, with its current name, `limit` at a time. */
export async function currentKeys(paths, limit = 16) {
  const keys = new Map();
  let next = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (next < paths.length) {
        const p = paths[next++];
        keys.set(p, await keyOf(p));
      }
    }),
  );
  return keys;
}

// THE LIST OF WHAT IS IN R2: cloudflare/media.json, in Git, written only by
// `npm run media:upload` after an upload succeeded. MEDIA_LEDGER points the
// scripts at another file, for local tests that must not touch it.
export const LEDGER = process.env.MEDIA_LEDGER ? resolve(ROOT, process.env.MEDIA_LEDGER) : join(ROOT, "cloudflare", "media.json");

export function readLedger() {
  if (!existsSync(LEDGER)) return {};
  const data = JSON.parse(readFileSync(LEDGER, "utf8"));
  return data.files ?? {};
}

export function writeLedger(files) {
  const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  const tmp = `${LEDGER}.tmp`;
  writeFileSync(tmp, `${JSON.stringify({ files: sorted }, null, 2)}\n`);
  renameSync(tmp, LEDGER);
}

export const isFile = (p) => existsSync(p) && statSync(p).isFile();
