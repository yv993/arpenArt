// THE PICTURES AND FILMS IN R2. docs/CLOUDFLARE.md explains when to run what.
//
//   npm run media:upload   uploads every file of /public's folders that R2 does
//                          not hold yet (new or changed), then records it in
//                          cloudflare/media.json. Needs `npx wrangler login`.
//                          Stopped half way, it carries on where it stopped.
//   npm run media:check    fails when a file is not in R2 under its current
//                          content. CI runs it, so a forgotten upload cannot
//                          be merged. No network, no login.
//   npm run media:seed-local -- <folder>...
//                          puts those folders into the LOCAL test R2 that
//                          `npm run cf:preview` reads (CI does this too).
//
// Nothing here deletes anything in R2. A file removed from /public stays in
// R2, so a rollback to an older deploy still finds it.
import { spawn } from "node:child_process";
import { join, relative } from "node:path";
import {
  LEDGER,
  PUBLIC,
  ROOT,
  currentKeys,
  filesIn,
  mediaBucket,
  mediaFolders,
  readLedger,
  readWrangler,
  typeOf,
  writeLedger,
} from "./cf-lib.mjs";

const WRANGLER = join(ROOT, "node_modules", "wrangler", "bin", "wrangler.js");
const [command, ...args] = process.argv.slice(2);

/** `wrangler r2 object put`, quietly; resolves with its exit code and the
 *  tail of its output (wrangler prints the bucket and key, never a token). */
function put(bucket, key, path, where) {
  return new Promise((resolve) => {
    const child = spawn(
      process.execPath,
      [WRANGLER, "r2", "object", "put", `${bucket}/${key}`, "--file", join(PUBLIC, path), "--content-type", typeOf(path), where],
      { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, WRANGLER_SEND_METRICS: "false" } },
    );
    let out = "";
    child.stdout.on("data", (c) => (out += c));
    child.stderr.on("data", (c) => (out += c));
    child.on("close", (code) => resolve({ code, out: out.trim().split("\n").slice(-6).join("\n") }));
  });
}

/** Runs `work` over `items`, `limit` at a time; stops starting new ones
 *  once `stop()` says so. */
async function pool(items, limit, work, stop = () => false) {
  let next = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (next < items.length && !stop()) await work(items[next++]);
    }),
  );
}

/** The files of the served folders that R2 can hold, with their current names. */
async function wanted() {
  const folders = mediaFolders();
  const all = filesIn(folders);
  const media = all.filter((p) => typeOf(p));
  return { folders, all, media, keys: await currentKeys(media) };
}

async function check() {
  const { media, keys } = await wanted();
  const ledger = readLedger();
  const stale = media.filter((p) => ledger[p] !== keys.get(p));
  if (stale.length) {
    console.error(`media:check: ${stale.length} of ${media.length} files are not in R2 under their current content:`);
    for (const p of stale.slice(0, 20)) console.error(`  public/${p}${ledger[p] ? " (changed since its upload)" : " (never uploaded)"}`);
    if (stale.length > 20) console.error(`  …and ${stale.length - 20} more`);
    console.error("Run `npm run media:upload` (after `npx wrangler login`), then commit cloudflare/media.json.");
    process.exit(1);
  }
  console.log(`media:check: all ${media.length} files are in R2 (${relative(ROOT, LEDGER)}).`);
}

async function upload() {
  const bucket = mediaBucket(readWrangler());
  const { media, keys } = await wanted();
  const ledger = readLedger();
  // forget files that left /public; their objects stay in R2 for rollbacks
  for (const p of Object.keys(ledger)) if (!keys.has(p)) delete ledger[p];
  const todo = media.filter((p) => ledger[p] !== keys.get(p));
  if (!todo.length) {
    writeLedger(ledger);
    console.log(`media:upload: nothing to do; all ${media.length} files are in R2.`);
    return;
  }
  console.log(`media:upload: ${todo.length} of ${media.length} files to upload to R2 bucket "${bucket}"…`);
  let done = 0;
  const failed = [];
  // the first failures are usually the same one (not logged in, no bucket):
  // stop early instead of failing a thousand times
  await pool(
    todo,
    6,
    async (p) => {
      const r = await put(bucket, keys.get(p), p, "--remote");
      if (r.code === 0) {
        ledger[p] = keys.get(p);
        writeLedger(ledger);
        done += 1;
        if (done % 50 === 0 || done === todo.length) console.log(`  ${done}/${todo.length}`);
      } else {
        failed.push(p);
        console.error(`  failed: public/${p}\n${r.out.replace(/^/gm, "    ")}`);
      }
    },
    () => failed.length >= 3 && done === 0,
  );
  writeLedger(ledger);
  if (failed.length || done < todo.length) {
    console.error(`media:upload: ${done} uploaded, ${todo.length - done} not. Fix the error above and run it again; it carries on from here.`);
    process.exit(1);
  }
  console.log(`media:upload: ${done} uploaded. Commit cloudflare/media.json.`);
}

async function seedLocal() {
  const bucket = mediaBucket(readWrangler());
  const folders = mediaFolders();
  const pick = args.length ? args : folders;
  const unknown = pick.filter((f) => !folders.includes(f));
  if (unknown.length) throw new Error(`not a folder of /public: ${unknown.join(", ")}`);
  const media = filesIn(pick).filter((p) => typeOf(p));
  const keys = await currentKeys(media);
  // MEDIA_LEDGER set: record them, so a local build routes them to R2 (tests
  // only; the real cloudflare/media.json is written by `upload` alone)
  const record = !!process.env.MEDIA_LEDGER;
  const ledger = record ? readLedger() : null;
  console.log(`media:seed-local: ${media.length} files from ${pick.join(", ")} into the local R2…`);
  let failed = 0;
  // one at a time: parallel local writers share one local store and lose the race
  await pool(media, 1, async (p) => {
    const r = await put(bucket, keys.get(p), p, "--local");
    if (r.code !== 0) {
      failed += 1;
      console.error(`  failed: public/${p}\n${r.out.replace(/^/gm, "    ")}`);
    } else if (ledger) ledger[p] = keys.get(p);
  });
  if (ledger) writeLedger(ledger);
  if (failed) process.exit(1);
  console.log(`media:seed-local: done${record ? ` (recorded in ${process.env.MEDIA_LEDGER})` : ""}.`);
}

const commands = { check, upload, "seed-local": seedLocal };
if (!commands[command]) {
  console.error(`usage: node scripts/media.mjs ${Object.keys(commands).join("|")} [folder…]`);
  process.exit(2);
}
commands[command]().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
