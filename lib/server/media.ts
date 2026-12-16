// ============================================================================
// PICTURES UPLOADED IN THE ADMIN PANEL.
//
//  · On Cloudflare they go to the R2 bucket (binding MEDIA) as
//    uploads/<fingerprint>.<ext>, and cloudflare/worker.ts serves /uploads/*
//    from there with the edge cache. The name is the content's SHA-256, so a
//    name never changes what it shows and can be cached for a year.
//  · On a developer's computer they go to .uploads-dev/ (git-ignored, outside
//    /public on purpose: every /public folder is a deployed folder) and
//    app/uploads/[name]/route.ts serves them.
//  · Nothing here deletes a file: replacing a picture only points the shop at
//    a new one, so "Back to original" and an older edit always still work.
// ============================================================================

const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

export const UPLOAD_NAME = /^[0-9a-f]{32}(-sm)?\.(webp|jpg|png)$/;
const DEV_DIR = ".uploads-dev";
const YEAR = "public, max-age=31536000, immutable";

type MediaEnv = { MEDIA?: R2Like };
type R2Like = {
  put(key: string, value: Uint8Array, o: { httpMetadata: { contentType: string; cacheControl: string } }): Promise<unknown>;
  get(key: string): Promise<{ body: ReadableStream; httpEtag: string } | null>;
};

async function bucket(): Promise<R2Like | null> {
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  return ((await getCloudflareContext({ async: true })).env as MediaEnv).MEDIA ?? null;
}

/** what kind of picture the bytes are, by their first bytes; null = neither */
export function pictureType(b: Uint8Array): "webp" | "jpg" | "png" | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b.length > 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  // PNG: a cut-out from a browser that cannot write WebP (Safari) keeps its
  // see-through background this way; JPEG has none
  if (b.length > 8 && b[0] === 0x89 && ascii(1, 4) === "PNG") return "png";
  return null;
}

/** Keeps one picture and returns its public address, "/uploads/<name>". */
export async function keepPicture(bytes: Uint8Array, small: boolean): Promise<string> {
  const type = pictureType(bytes);
  if (!type) throw new Error("not a WebP, JPEG or PNG picture");
  const name = `${(await digest(bytes)).slice(0, 32)}${small ? "-sm" : ""}.${type}`;
  const contentType = `image/${type === "jpg" ? "jpeg" : type}`;
  if (onWorkers) {
    const b = await bucket();
    if (!b) throw new Error("no MEDIA bucket");
    await b.put(`uploads/${name}`, bytes, { httpMetadata: { contentType, cacheControl: YEAR } });
  } else {
    const { mkdir, writeFile } = await import("node:fs/promises");
    await mkdir(DEV_DIR, { recursive: true });
    await writeFile(`${DEV_DIR}/${name}`, bytes);
  }
  return `/uploads/${name}`;
}

/** the SHA-256 of the bytes themselves, as hex */
async function digest(bytes: Uint8Array): Promise<string> {
  const d = new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", bytes));
  return Array.from(d, (x) => x.toString(16).padStart(2, "0")).join("");
}

/** one uploaded file, for app/uploads/[name]/route.ts (a developer's computer;
 *  on Cloudflare the Worker answers /uploads/* before the site does) */
export async function readPicture(name: string): Promise<Response> {
  if (!UPLOAD_NAME.test(name)) return new Response("Not found", { status: 404 });
  const headers = {
    "content-type": name.endsWith(".webp") ? "image/webp" : name.endsWith(".png") ? "image/png" : "image/jpeg",
    "cache-control": YEAR,
    "x-content-type-options": "nosniff",
  };
  if (onWorkers) {
    const o = await (await bucket())?.get(`uploads/${name}`);
    return o ? new Response(o.body, { headers: { ...headers, etag: o.httpEtag } }) : new Response("Not found", { status: 404 });
  }
  const { readFile } = await import("node:fs/promises");
  try {
    return new Response(new Uint8Array(await readFile(`${DEV_DIR}/${name}`)), { headers });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
