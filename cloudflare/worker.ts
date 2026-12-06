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
    // "/studio/film-01.mp4": a folder, then at least one more character. The
    // pages /cart and /stories share a folder's name and are not matched.
    const slash = pathname.indexOf("/", 1);
    if (slash > 0 && slash < pathname.length - 1 && FOLDERS.has(pathname.slice(1, slash))) {
      return serveFile(request, env, pathname.slice(1, slash), pathname);
    }
    return nextSite.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;

async function serveFile(request: Request, env: Env, folder: string, pathname: string): Promise<Response> {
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
    try {
      const res = await fromR2(request, env.MEDIA, key);
      if (res) return withHeaders(res, headers);
      console.warn(`R2 has no ${key}; serving the deployed copy of /${path}`);
    } catch (err) {
      console.error(`R2 failed for /${path}; serving the deployed copy`, err);
    }
  }
  return withHeaders(await env.ASSETS.fetch(request), headers);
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
