// `npm run cf:build`: THE CLOUDFLARE BUILD. Workers Builds runs this on every
// push, and so does CI. docs/CLOUDFLARE.md explains the whole setup.
//
//  1. The non-secret settings in wrangler.jsonc `vars` (SITE_ORIGIN) are
//     handed to the build too: pages made in advance read them while they are
//     made, and a Worker's vars only exist once it runs. So is whether the
//     Worker has a database (ORDERS_DATABASE, for the privacy page).
//  2. OpenNext builds the site into .open-next/, and the pages it made in
//     advance are put among the deployed files, for every way of deploying.
//  3. NO VALUE FROM A LOCAL .env FILE MAY LEAVE THIS MACHINE. OpenNext copies
//     every .env* file it finds into the build: compiled into the Worker
//     (.open-next/cloudflare/next-env.mjs) and as plain files beside the
//     server code. This site's settings live in Cloudflare instead, and a
//     developer's .env.local holds database passwords. So both are removed,
//     and then the whole build is searched for any local value; one found
//     fails the build. Only key names are printed, never a value. Workers
//     Builds has no .env files at all.
//  4. The Worker's table of the files in R2 (.open-next/media-routes.mjs) and
//     the headers of everything served without the Worker
//     (.open-next/assets/_headers). Both come from next.config.mjs
//     `headers()`, so Cloudflare sends exactly the headers Next.js would.
import { spawnSync } from "node:child_process";
import { cpSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, currentKeys, filesIn, isFile, mediaFolders, readLedger, readWrangler, typeOf } from "./cf-lib.mjs";

const OUT = join(ROOT, ".open-next");
const wrangler = readWrangler();
// fail before a long build, not after it
const folders = mediaFolders(wrangler);

// 1 ─ the non-secret vars, unless the build environment already sets them
for (const [name, value] of Object.entries(wrangler.vars ?? {})) {
  if (typeof value === "string" && !process.env[name]) process.env[name] = value;
}
// the privacy page names the database only when the Worker can reach one
// (lib/server/db.ts reads the HYPERDRIVE binding)
if ((wrangler.hyperdrive ?? []).some((h) => h.binding === "HYPERDRIVE")) process.env.ORDERS_DATABASE = "1";

// 2 ─ the OpenNext build (which runs `npm run build`, i.e. `next build`)
const cli = join(ROOT, "node_modules", "@opennextjs", "cloudflare", "dist", "cli", "index.js");
const built = spawnSync(process.execPath, [cli, "build"], { cwd: ROOT, stdio: "inherit", env: process.env });
if (built.status !== 0) process.exit(built.status ?? 1);

// 2b ─ the pages made at build time, into the deployed files, where
// open-next.config.ts reads them (cdn-cgi/_next_cache). OpenNext copies them
// only inside its own `deploy`/`upload`/`preview` commands; a pull request's
// preview is deployed by `wrangler preview`, which skips that, and every page
// with `dynamicParams = false` (the /shop pages) was a 404 there.
cpSync(join(OUT, "cache"), join(OUT, "assets", "cdn-cgi", "_next_cache"), { recursive: true });

// 3 ─ no local .env value in the build. OpenNext puts them in two places: the
// values compiled into the Worker, and plain copies of the files beside the
// server code.
const envFile = join(OUT, "cloudflare", "next-env.mjs");
if (isFile(envFile)) {
  const bundled = await import(`${pathToFileURL(envFile).href}?t=${Date.now()}`);
  const names = [...new Set(Object.values(bundled).flatMap((o) => Object.keys(o ?? {})))];
  writeFileSync(envFile, "export const production = {};\nexport const development = {};\nexport const test = {};\n");
  if (names.length) console.log(`cf:build: left out of the Worker, from local .env files: ${names.join(", ")}`);
}
const copies = [];
const findCopies = (dir) => {
  for (const d of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, d.name);
    if (d.isDirectory()) findCopies(abs);
    else if (d.name.startsWith(".env") || d.name === ".dev.vars") copies.push(abs);
  }
};
findCopies(OUT);
for (const abs of copies) rmSync(abs);
if (copies.length) console.log(`cf:build: removed copies of local env files: ${copies.map((p) => relative(ROOT, p)).join(", ")}`);

/** Values in the project's .env* files (not .env.example), by key name. A
 *  NEXT_PUBLIC_ value is public by definition and may be in the build. */
function localValues() {
  const found = [];
  for (const name of readdirSync(ROOT)) {
    if (!name.startsWith(".env") || name === ".env.example" || !isFile(join(ROOT, name))) continue;
    for (const raw of readFileSync(join(ROOT, name), "utf8").split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
      const key = m ? m[1] : "(a line with no name)";
      if (key.startsWith("NEXT_PUBLIC_")) continue;
      const value = (m ? m[2] : line).replace(/^(['"])(.*)\1$/, "$2").trim();
      if (value.length >= 8) found.push({ file: name, key, value });
    }
  }
  return found;
}

const secrets = localValues();
if (secrets.length) {
  const SKIP = new Set([".mp4", ".webm", ".webp", ".png", ".jpg", ".jpeg", ".gif", ".avif", ".ico", ".woff", ".woff2", ".ttf", ".wasm", ".node"]);
  const leaks = [];
  const walk = (dir) => {
    for (const d of readdirSync(dir, { withFileTypes: true })) {
      const abs = join(dir, d.name);
      if (d.isDirectory()) walk(abs);
      else if (d.isFile() && !SKIP.has(extname(d.name).toLowerCase()) && statSync(abs).size < 64 * 1024 * 1024) {
        const text = readFileSync(abs, "latin1");
        for (const s of secrets) if (text.includes(s.value)) leaks.push(`${s.key} (from ${s.file}) is in ${relative(ROOT, abs)}`);
      }
    }
  };
  walk(OUT);
  if (leaks.length) {
    console.error("cf:build: STOPPED. A value from a local .env file is inside the build:");
    for (const l of leaks) console.error(`  ${l}`);
    console.error("Do not deploy this build. Build from a clean copy of the branch (no .env files), or move the file away.");
    process.exit(1);
  }
}

// 4 ─ headers, exactly as next.config.mjs gives them in production
process.env.NODE_ENV = "production";
const nextConfig = (await import(`${pathToFileURL(join(ROOT, "next.config.mjs")).href}?t=${Date.now()}`)).default;
const rules = typeof nextConfig.headers === "function" ? await nextConfig.headers() : [];
const { getPathMatch } = (await import("next/dist/shared/lib/router/utils/path-match.js")).default;
const matchers = rules.map((rule) => {
  // `has`/`missing` depend on the request, which a fixed table cannot know
  if (rule.has || rule.missing || rule.basePath === false || rule.locale === false) {
    throw new Error(`cf:build: next.config.mjs headers() rule ${rule.source} uses has/missing/basePath/locale; teach scripts/cf-build.mjs about it`);
  }
  return { match: getPathMatch(rule.source, { strict: true, removeUnnamedParams: true }), headers: rule.headers };
});
/** The headers Next.js sends for this path: every matching rule, in order,
 *  a later value replacing an earlier one of the same name. */
const headersFor = (pathname) => {
  const out = new Map();
  for (const m of matchers) if (m.match(pathname)) for (const h of m.headers) out.set(h.key.toLowerCase(), [h.key, h.value]);
  return [...out.values()].sort(([a], [b]) => (a < b ? -1 : 1));
};

const sets = [];
const setIndex = (headers) => {
  const json = JSON.stringify(headers);
  let i = sets.findIndex((s) => JSON.stringify(s) === json);
  if (i < 0) i = sets.push(headers) - 1;
  return i;
};

const all = filesIn(folders);
const media = all.filter((p) => typeOf(p));
const keys = await currentKeys(media);
const ledger = readLedger();
const files = {};
let inR2 = 0;
const notInR2 = [];
for (const p of all) {
  const key = typeOf(p) && ledger[p] === keys.get(p) ? ledger[p] : null;
  if (key) inR2 += 1;
  else if (typeOf(p)) notInR2.push(p);
  files[p] = [key, setIndex(headersFor(`/${p}`))];
}
// a path in a folder that is not a file: the folder's headers, for the 404
const missing = Object.fromEntries(folders.map((f) => [f, setIndex(headersFor(`/${f}/__no_such_file__`))]));

writeFileSync(
  join(OUT, "media-routes.mjs"),
  `// written by scripts/cf-build.mjs; read by cloudflare/worker.ts\nexport default ${JSON.stringify({ folders, headers: sets, files, missing })};\n`,
);

// What Cloudflare's file hosting serves without the Worker: /_next/static
// (named by content, so kept for a year, as Next.js does) and anything else
// outside the folders above.
const block = (pattern, headers) => [pattern, ...headers.map(([k, v]) => `  ${k}: ${v}`)].join("\n");
writeFileSync(
  join(OUT, "assets", "_headers"),
  [
    "# written by scripts/cf-build.mjs from next.config.mjs headers()",
    block("/*", headersFor("/__any_other_file__").filter(([k]) => k.toLowerCase() !== "cache-control")),
    block("/_next/static/*", [["Cache-Control", "public, max-age=31536000, immutable"]]),
    "",
  ].join("\n\n"),
);

console.log(`cf:build: ${inR2} of ${media.length} pictures and films are served from R2.`);
if (notInR2.length) {
  console.log(`cf:build: ${notInR2.length} are not in R2 yet and come from the deploy's own copy, which cannot send part of a file:`);
  for (const p of notInR2.slice(0, 10)) console.log(`  public/${p}`);
  if (notInR2.length > 10) console.log(`  …and ${notInR2.length - 10} more. Run \`npm run media:upload\`.`);
}
