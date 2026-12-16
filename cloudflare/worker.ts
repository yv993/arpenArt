// THE WORKER'S ENTRY (wrangler.jsonc `main`). docs/CLOUDFLARE.md explains it.
//
// Requests for the folders of /public (wrangler.jsonc `run_worker_first`)
// are answered here, from R2. Everything else goes to the Next.js site that
// OpenNext built.
//
// WHY NOT CLOUDFLARE'S BUILT-IN FILE HOSTING: it always sends a whole file
// (200), never a part of one (206). Safari plays a film only from a server
// that sends parts, and every browser needs parts to jump ahead in a film
// without downloading it all. R2 can send parts.
//
// THE SITE NEVER BREAKS FOR R2. A file R2 does not hold (not uploaded yet, or
// changed since, see scripts/cf-lib.mjs) or an R2 error is answered from the
// deploy's own copy of /public instead: whole files only, but never a missing
// picture and never an outdated one.
//
// THE EDGE CACHE. A file's name in R2 holds a fingerprint of its content, so a
// copy of it can never be outdated. Each Cloudflare data centre keeps its own
// copy (the Cache API: per data centre, never shared), filled in the
// background from one whole read of R2 the first time the file is asked for
// there. After that the copy answers whole files, parts (206) and "not
// modified" (304) itself, without the Worker reading R2: faster, and fewer
// paid R2 reads. Where the cache holds nothing (a local run, a copy evicted)
// R2 answers exactly as before.

// @ts-expect-error: written by `opennextjs-cloudflare build`
import nextSite from "../.open-next/worker.js";
// @ts-expect-error: written by scripts/cf-build.mjs
import routes from "../.open-next/media-routes.mjs";

interface Routes {
  /** the folders of /public, as in wrangler.jsonc run_worker_first */
  folders: string[];
  /** the header sets of next.config.mjs headers(), each listed once */
  headers: [string, string][][];
  /** every file in those folders: its name in R2 (null: serve the deploy's
   *  copy) and its header set */
  files: Record<string, [string | null, number]>;
  /** per folder: the header set for a path that is not a file */
  missing: Record<string, number>;
}

const table = routes as Routes;
const FOLDERS = new Set(table.folders);

/** how long a data centre may keep its copy; the content never changes under
 *  its name, so this only bounds how long an unused file takes up room */
const EDGE_SECONDS = 30 * 24 * 60 * 60;
/** files this Worker instance is reading into the cache right now: a film
 *  played in Safari asks for many parts at once, and one read is enough */
const filling = new Set<string>();

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
    // ONE ADDRESS: the bare domain (arpenart.com) sends every request on to
    // the www address that SITE_ORIGIN names, path and query kept, so links,
    // sign-in cookies and search engines all see a single site. 308 keeps the
    // method, so a form posted to the bare domain is not turned into a GET.
    const site = new URL(env.SITE_ORIGIN);
    if (site.hostname.startsWith("www.") && url.hostname === site.hostname.slice(4)) {
      return Response.redirect(`${site.origin}${pathname}${url.search}`, 308);
    }
    // PICTURES UPLOADED IN THE ADMIN PANEL (lib/server/media.ts): R2 only,
    // never the deploy's files. Named by their content, so cached for a year.
    if (UPLOAD.test(pathname)) return serveUpload(request, env, ctx, url, pathname.slice(1));
    // "/studio/film-01.mp4": a folder, then at least one more character. The
    // pages /cart and /stories share a folder's name and are not matched.
    const slash = pathname.indexOf("/", 1);
    if (slash > 0 && slash < pathname.length - 1 && FOLDERS.has(pathname.slice(1, slash))) {
      return serveFile(request, env, ctx, url, pathname.slice(1, slash), pathname);
    }
    return nextSite.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;

const UPLOAD = /^\/uploads\/[0-9a-f]{32}(-sm)?\.(webp|jpg|png)$/;
const UPLOAD_HEADERS: [string, string][] = [
  ["cache-control", "public, max-age=31536000, immutable"],
  ["x-content-type-options", "nosniff"],
];

async function serveUpload(request: Request, env: Env, ctx: ExecutionContext, url: URL, key: string): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });
  const copy = `${url.origin}/__r2/${key}`;
  if (request.method === "GET") {
    try {
      const hit = await fromEdge(request, copy);
      if (hit) return withHeaders(hit, UPLOAD_HEADERS);
    } catch (err) {
      console.warn(`the edge cache failed for /${key}; asking R2`, err);
    }
  }
  const res = await fromR2(request, env.MEDIA, key);
  if (!res) return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  return withHeaders(request.method === "GET" ? keep(ctx, env.MEDIA, copy, key, res) : res, UPLOAD_HEADERS);
}

async function serveFile(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  url: URL,
  folder: string,
  pathname: string,
): Promise<Response> {
  let path = "";
  try {
    path = decodeURIComponent(pathname.slice(1));
  } catch {
    /* a malformed %-escape is no file; the deploy's copy answers 404 */
  }
  const entry = Object.hasOwn(table.files, path) ? table.files[path] : undefined;
  const headers = table.headers[entry ? entry[1] : table.missing[folder]] ?? [];
  const key = entry?.[0];
  if (key && (request.method === "GET" || request.method === "HEAD")) {
    // the copy's address: the file's R2 name, on this site's own host
    const copy = `${url.origin}/__r2/${encodeURI(key)}`;
    if (request.method === "GET") {
      try {
        const hit = await fromEdge(request, copy);
        if (hit) return withHeaders(hit, headers);
      } catch (err) {
        console.warn(`the edge cache failed for /${path}; asking R2`, err);
      }
    }
    try {
      const res = await fromR2(request, env.MEDIA, key);
      if (res) return withHeaders(request.method === "GET" ? keep(ctx, env.MEDIA, copy, key, res) : res, headers);
      console.warn(`R2 has no ${key}; serving the deployed copy of /${path}`);
    } catch (err) {
      console.error(`R2 failed for /${path}; serving the deployed copy`, err);
    }
  }
  return withHeaders(await env.ASSETS.fetch(request), headers);
}

/** The data centre's copy, answering this request, or null. Only an answer of
 *  the kind asked for is taken: a part for a Range request, the file or "not
 *  modified" otherwise. Anything else (a range the copy could not serve) is
 *  left to R2, which knows the 416 rules. */
async function fromEdge(request: Request, copy: string): Promise<Response | null> {
  const ask = new Headers();
  for (const name of ["if-none-match", "if-modified-since"]) {
    const value = request.headers.get(name);
    if (value) ask.set(name, value);
  }
  // as in fromR2: with If-Range, the whole file, which is always right
  const ranged = request.headers.has("range") && !request.headers.has("if-range");
  if (ranged) ask.set("range", request.headers.get("range") as string);
  const hit = await caches.default.match(new Request(copy, { headers: ask }));
  if (!hit) return null;
  const fits = hit.status === 304 || (ranged ? hit.status === 206 : hit.status === 200);
  if (!fits) {
    await hit.body?.cancel();
    return null;
  }
  // the copy's own cache time is for the data centre; the visitor gets the
  // folder's, from withHeaders, exactly as from R2
  const out = new Response(hit.body, hit);
  out.headers.delete("cache-control");
  return out;
}

/** Puts the file in the data centre's cache, in the background, and returns
 *  what the visitor gets. A whole file just read is split in two: one stream to
 *  the visitor, one to the cache. For a part or a "not modified", the whole
 *  file is read once more, from R2. */
function keep(ctx: ExecutionContext, bucket: R2Bucket, copy: string, key: string, sent: Response): Response {
  if (sent.status === 200 && sent.body) {
    const [visitor, cache] = sent.body.tee();
    ctx.waitUntil(store(copy, new Response(cache, sent)));
    return new Response(visitor, sent);
  }
  if ((sent.status === 206 || sent.status === 304) && !filling.has(copy)) {
    filling.add(copy);
    ctx.waitUntil(
      bucket
        .get(key)
        .then((object) => {
          if (!object) return;
          const headers = metadata(object);
          headers.set("content-length", String(object.size));
          return store(copy, new Response(object.body, { headers }));
        })
        .catch((err) => console.warn(`could not read ${key} for the edge cache`, err))
        .finally(() => filling.delete(copy)),
    );
  }
  return sent;
}

async function store(copy: string, whole: Response): Promise<void> {
  const out = new Response(whole.body, whole);
  out.headers.set("cache-control", `public, max-age=${EDGE_SECONDS}`);
  try {
    await caches.default.put(copy, out);
  } catch (err) {
    console.warn(`the edge cache did not keep ${copy}`, err);
  }
}

/** The file from R2, or null when R2 does not have it. Answers a part (206)
 *  for a Range request, "not modified" (304) for a matching If-None-Match or
 *  If-Modified-Since, 416 for a range past the end, and headers alone for
 *  HEAD. One range per request; a list of ranges gets the whole file, which
 *  HTTP allows. */
async function fromR2(request: Request, bucket: R2Bucket, key: string): Promise<Response | null> {
  if (request.method === "HEAD") {
    const head = await bucket.head(key);
    if (!head) return null;
    const headers = metadata(head);
    headers.set("content-length", String(head.size));
    return new Response(null, { headers });
  }

  // only the "not modified" conditions: an If-Match that failed must not
  // turn into a 304
  const conditions = new Headers();
  for (const name of ["if-none-match", "if-modified-since"]) {
    const value = request.headers.get(name);
    if (value) conditions.set(name, value);
  }
  // If-Range is not supported by R2: send the whole file, which is always right
  const ranged = request.headers.has("range") && !request.headers.has("if-range");

  let object: R2Object | R2ObjectBody | null;
  try {
    object = await bucket.get(key, {
      onlyIf: conditions.has("if-none-match") || conditions.has("if-modified-since") ? conditions : undefined,
      range: ranged ? request.headers : undefined,
    });
  } catch (err) {
    // R2's "range not satisfiable"
    if (err instanceof Error && err.message.endsWith("(10039)")) {
      const head = await bucket.head(key);
      if (!head) return null;
      return new Response(null, { status: 416, headers: { "content-range": `bytes */${head.size}` } });
    }
    throw err;
  }
  if (!object) return null;

  const headers = metadata(object);
  // a condition held: the browser's copy is current
  if (!("body" in object)) return new Response(null, { status: 304, headers });

  if (ranged && pastTheEnd(request.headers.get("range"), object.size)) {
    await object.body.cancel();
    return new Response(null, { status: 416, headers: { "content-range": `bytes */${object.size}` } });
  }
  const part = ranged ? partOf(object) : null;
  if (part) {
    headers.set("content-range", `bytes ${part.offset}-${part.offset + part.length - 1}/${object.size}`);
    headers.set("content-length", String(part.length));
    return new Response(object.body, { status: 206, headers });
  }
  headers.set("content-length", String(object.size));
  return new Response(object.body, { headers });
}

function metadata(object: R2Object): Headers {
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("last-modified", object.uploaded.toUTCString());
  headers.set("accept-ranges", "bytes");
  return headers;
}

/** A single range that starts at or past the end of the file, or asks for
 *  its last 0 bytes: HTTP's 416. R2 throws (10039) for these, but its local
 *  stand-in sends the whole file instead, so the Worker checks itself. */
function pastTheEnd(range: string | null, size: number): boolean {
  const m = /^bytes=(\d*)-(\d*)$/.exec(range?.trim() ?? "");
  if (!m || (m[1] === "" && m[2] === "")) return false;
  return m[1] === "" ? Number(m[2]) === 0 : Number(m[1]) >= size;
}

/** The bytes R2 sent, as offset and length, for any of the three range
 *  forms: "0-99", "100-" and "-100". Null when R2 sent the whole file. */
function partOf(object: R2ObjectBody): { offset: number; length: number } | null {
  const range = object.range as { offset?: number; length?: number; suffix?: number } | undefined;
  if (!range) return null;
  if (typeof range.suffix === "number") {
    const length = Math.min(range.suffix, object.size);
    return length > 0 ? { offset: object.size - length, length } : null;
  }
  const offset = range.offset ?? 0;
  const length = range.length ?? object.size - offset;
  return length > 0 ? { offset, length } : null;
}

/** Next.js's headers for this path (next.config.mjs, via scripts/cf-build.mjs).
 *  The day-long cache only on a file actually sent: a 404 kept for a day
 *  would hide a file uploaded a minute later. */
function withHeaders(res: Response, headers: [string, string][]): Response {
  const out = new Response(res.body, res);
  const sent = res.status === 200 || res.status === 206 || res.status === 304;
  for (const [name, value] of headers) {
    if (!sent && name.toLowerCase() === "cache-control") continue;
    out.headers.set(name, value);
  }
  return out;
}
