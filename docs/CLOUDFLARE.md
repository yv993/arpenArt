# Cloudflare: files, deploys, merges and settings

The site moves from Vercel to **Cloudflare Workers** (Workers Paid, $5 a month). This page says
where everything lives, how a change reaches the site, and where each setting and secret goes.
Dashboard labels change from time to time. Where a button may have another name, the text says
*(label may differ)*: look for the nearest equivalent.

The site's address is **`https://www.arpenart.com`** (section 10); `arpenart.com` sends visitors
on to it. The old Vercel site stays up, unchanged, until it is switched off (section 7).

---

## 1. What runs where

| Part | Where | File |
|---|---|---|
| The site (pages, API routes) | A Cloudflare **Worker** named `arpenart`, built by OpenNext | `wrangler.jsonc`, `open-next.config.ts` |
| The pictures and films of the 11 folders of `public/` | The private **R2 bucket** `arpenart-media`, sent by our own code | `cloudflare/worker.ts` |
| The master copy of every picture and film | `public/` in Git, as before | — |
| The list of what is in R2 | Git | `cloudflare/media.json` |
| Secrets (Resend key, sign-in key…) | The Cloudflare dashboard (section 5) | — |
| The database | Neon (Postgres, Frankfurt). The site **saves** each order and contact message there, through **Hyperdrive** (section 9); products are still read from the code | `lib/server/db.ts`, `prisma/README.md` |

## 2. The files in R2

**Why R2:** Cloudflare's built-in file hosting always sends a whole file. Safari plays a film only
from a server that can send part of one (HTTP 206), and every browser needs parts to jump ahead
in a film. R2 can send parts, so `cloudflare/worker.ts` answers every request for the 11 folders
(`art brand cart globe hero map products puzzle stockists stories studio`) from R2.

**The addresses don't change.** `/studio/film-01.mp4` is still `/studio/film-01.mp4`.

**How an old file can never be shown by mistake:**

- In R2, a file's name carries a fingerprint of its content: `public/studio/film-01.mp4` is
  `studio/film-01.<12 letters and digits>.mp4`. A changed file gets a new name.
- `cloudflare/media.json` lists what was uploaded. Only `npm run media:upload` writes it.
- The build sends a file to R2 only when its fingerprint matches the file in `public/` today.
  If a file was changed and not uploaded, the Worker sends the deploy's own copy of it instead.
  That copy is whole files only, but it is never an old picture and never a missing one.
- **CI fails** while any picture or film is not uploaded (`npm run media:check`), so a forgotten
  upload cannot be merged.
- If R2 fails, the Worker also sends the deploy's own copy.
- **Nothing is ever deleted from R2.** Old versions stay, so a rollback (section 6) still finds
  its files. R2 costs nothing at this size (125 MB of the free 10 GB).

**The edge cache:** each Cloudflare data centre keeps its own copy of a file once a visitor
near it has asked for it, read once from R2 in the background. Later requests there, for whole
files, parts (206) or "not modified" (304), are answered from that copy without reading R2:
faster, and fewer paid R2 reads. Because a file's name in R2 carries its fingerprint, a copy is
never out of date and never needs purging. A copy that is not there yet, or was evicted, simply
means R2 answers, as before. The visitor's own browser cache time is unchanged (one day).

**Adding or changing a picture or film:**

1. Put the file in its folder in `public/`. A new folder also needs a line `"/<folder>/*"` in
   `wrangler.jsonc` → `run_worker_first`. The build fails until it has one.
2. `npm run media:upload`. This needs `npx wrangler login` once on this computer. It uploads only
   new or changed files. If it stops half way, run it again and it carries on.
3. Commit the file **and** `cloudflare/media.json`, then open a pull request (section 4).

**Later:** an admin page will let Arpine upload pictures herself, straight to R2 under
`uploads/`. It needs admin sign-in and the database, so it is a separate task.

## 3. The first deploy (done once)

| # | Who | Step | Why |
|---|---|---|---|
| 1 | You | Have a Cloudflare account with **Workers Paid** | The free plan's limits are too small for this site |
| 2 | You | In the terminal, in the project folder: `npx wrangler login`, then click **Allow** in the browser | Lets the tools on this computer use the Cloudflare account. Undo any time with `npx wrangler logout`. |
| 3 | Developer | `npx wrangler r2 bucket create arpenart-media` | The private bucket for the files |
| 4 | Developer | `npm run media:upload`, then commit `cloudflare/media.json` | Puts all 1,082 pictures and films in R2 |
| 5 | Developer | In a **clean copy** of the branch (no `.env` files): `npm ci`, `npm run cf:build`, `npm run cf:deploy` | Creates the Worker `arpenart` and its `workers.dev` address |
| 6 | Developer | Put that address in `wrangler.jsonc` → `vars` → `SITE_ORIGIN`, then build and deploy again | Share pictures and sign-in links point to the right address |
| 7 | Developer | `SMOKE_BASE=https://arpenart.<account>.workers.dev SMOKE_ALLOW_REMOTE=1 SMOKE_PROD=1 npm run smoke` | Checks every page, header, and a film sent in parts |

## 4. How a change is merged and deployed

### One-time setup

1. **GitHub write access.** The owner of `github.com/yv993/arpenArt` adds the developer's GitHub
   account as a collaborator with **Write** access. *Why:* to push branches and open pull requests.
2. **Connect the repository to the Worker.** Cloudflare → **Workers & Pages** → `arpenart` →
   **Settings** → **Builds** → **Connect** *(label may differ)* → GitHub → `yv993/arpenArt`.
   The repository's owner approves the Cloudflare GitHub app for that repository.
   *Why:* Cloudflare then builds and deploys from GitHub by itself.
3. **Build settings** *(labels may differ)*:

   | Setting | Value |
   |---|---|
   | Production branch | `main` |
   | Build command | `npm run cf:build` |
   | Deploy command | `npx opennextjs-cloudflare deploy` |
   | Builds for non-production branches | **On** (they become Worker Previews; their settings are the `previews` block in `wrangler.jsonc`) |
   | Root directory | `/` (empty) |

   Node comes from `.nvmrc` (22). The Worker's name in the dashboard must stay `arpenart`, the
   `name` in `wrangler.jsonc`, or every build fails.

### Every change

```
branch → commit → push → pull request
   → GitHub CI: the Vercel build and the Cloudflare build, both with the smoke test
   → Cloudflare builds the branch and posts a preview link (not live)
open the preview link and check it → click Merge on GitHub
   → main is built and deployed to the Cloudflare site by itself
     (and to Vercel too, until Vercel is switched off)
```

- A preview **does not** get the site's secrets. Its settings come from the `previews` block in
  `wrangler.jsonc` (the address and the R2 bucket, which it only reads), and its secrets only from
  the dashboard's **Previews** tab *(label may differ)*. With none set there, a preview shows the
  pages and pictures, but sends no email and has sign-in off.
- Merge the database pull request (`feature/database`) before the Cloudflare one
  (`feature/cloudflare`): the second is built on the first.

## 5. Settings and secrets (env)

**Rules:**

- The master copy of every secret is in the **password manager**.
- Never paste a value into a chat, an issue, a commit or a screenshot.
- To make a random secret without showing it: `openssl rand -base64 32 | pbcopy`, then paste.

**Two places**, both under Cloudflare → **Workers & Pages** → `arpenart` → **Settings**:

- **(A) Build → Build variables and secrets** *(label may differ)*. Read while the site is built:
  the privacy page, the sign-in switch and the bot-check widget are decided then.
- **(B) Variables and Secrets** *(label may differ)*. Read while the site runs: emails, sign-in,
  the bot check.

**Put each value in A and in B, with the same value.** In B, always choose type **Secret**:
deploys never delete Secrets, but they do delete plain "Text" variables typed into the dashboard
(the Text variables of the Worker are the `vars` in `wrangler.jsonc`).

| Name | What it is | Where to get it | A | B |
|---|---|---|---|---|
| `RESEND_API_KEY` | Sends the emails | Resend → API Keys | Secret | Secret |
| `ORDER_TO_EMAIL` | The inbox that gets orders and messages. For testing: your own email | You | Secret | Secret |
| `MAIL_FROM` | The sender, e.g. `ArpenArt <shop@arpenart.com>`. Needs the domain verified in Resend (DNS records at GoDaddy, `docs/LAUNCH-CHECKLIST.md` §1.2). For a first test, `ArpenArt <onboarding@resend.dev>` sends only to the Resend account's own email, and sign-in stays off. | You / Resend | Text | Secret |
| `AUTH_SECRET` | Signs sign-in links and the sign-in cookie | `openssl rand -base64 32` | Secret | Secret |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | The bot-check widget | Cloudflare → Turnstile → the widget. Its hostnames: `arpenart.com` (and the `workers.dev` host while that is on). | Text | Secret |
| `TURNSTILE_SECRET_KEY` | The bot check on the server | The same widget | Secret | Secret |
| `ADMIN_SECRET` | Turns on the admin panel and keys the emailed sign-in codes (`docs/ADMIN.md`). Only read while the site runs | `openssl rand -base64 48 \| npx wrangler secret put ADMIN_SECRET` (the value is never shown) | — | Secret |
| `ADMIN_EMAILS` | The only emails that may sign in to the admin panel, comma separated (`docs/ADMIN.md`). Empty: the panel is off | `npx wrangler secret put ADMIN_EMAILS`, then type them | You | Secret |
| `CONTACT_FROM`, `ORDER_WEBHOOK_URL`, `CONTACT_WEBHOOK_URL`, `WEBHOOK_SECRET` | Only if they are used (see `README.md`) | You | Secret | Secret |

**Not on Cloudflare:**

- `NEXT_PUBLIC_SITE_URL` and the `GOOGLE_`/`YANDEX_`/`BING_` verification codes: only after the
  domain moves (section 7).
- `NEXT_PUBLIC_SIGNIN`: the build works it out.
- `RESEND_API_BASE`: test only.
- `DATABASE_URL`, `DB_ALLOW_HOST`: only in `.env.local` on a developer's computer. The site reaches the database through Hyperdrive instead (section 9).
- `SITE_ORIGIN`: already in `wrangler.jsonc`.

**After adding or changing a value:** Deployments → **Retry build** *(label may differ)*, or push
any change. A value only takes effect in a new build. Then open `/api/health` on the site: it
shows only true or false for each part, never a value.

**Local `.env` files never reach Cloudflare.** OpenNext would copy them into the build; `npm run
cf:build` removes those copies, then searches the whole build for any value from a local `.env`
file and stops if it finds one (it prints key names only). Workers Builds has no `.env` files.

## 6. When something breaks

- **Roll back:** Cloudflare → `arpenart` → **Deployments** → **⋯** on the last good version →
  **Rollback** *(label may differ)*. It takes seconds. Or: `npx wrangler rollback`.
- A rollback does not change R2 or the secrets. Old files stay in R2, so an older version still
  finds its pictures.
- **Logs:** Cloudflare → `arpenart` → **Observability** / **Logs** *(label may differ)*. An order
  that no email or webhook accepted is written there; it is the only copy.

## 7. The go-live: what is left

Done: the nameservers moved to Cloudflare, the domain is attached (section 10), and the privacy
page names the host the build is for. Still to do:

1. Verify `arpenart.com` in Resend, then set `MAIL_FROM` (an address `@arpenart.com`) and
   `ORDER_TO_EMAIL` (Arpine's inbox), in A and B, and build again.
2. Set `NEXT_PUBLIC_SITE_URL` to `https://www.arpenart.com` (A and B) and build again, when the
   site may be found by search engines. It opens robots.txt and the sitemap.
3. Turn off the `workers.dev` address (`"workers_dev": false` in `wrangler.jsonc`).
4. Switch Vercel off.

## 8. Commands

| Command | What it does |
|---|---|
| `npm run cf:build` | The Cloudflare build: OpenNext, the R2 table, the headers, the `.env` check |
| `npm run cf:preview` | Runs the built Worker on this computer, on `workerd`, at `http://localhost:8787`. Its R2 is a local, empty test store. |
| `npm run cf:deploy` | Deploys the built Worker (normally Workers Builds does this) |
| `npm run cf:typecheck` | Type-checks `cloudflare/worker.ts` |
| `npm run media:upload` | Uploads new or changed pictures and films to R2, and updates `cloudflare/media.json` |
| `npm run media:check` | Fails if a picture or film is not in R2 under its current content (CI runs it) |
| `npm run media:seed-local -- hero brand` | Puts those folders into the local test R2 that `cf:preview` reads |

## 9. The database (Hyperdrive)

**What is saved:** each order (with its lines and a first history entry), each contact message, and
the buyer's email as a customer. Saving happens before the emails. If the database is down or slow
(over 8 seconds), the order is still emailed, and the log says `not saved to the database: <code>`
with no personal data. `/api/health` shows `database: true` when the site has a database.

**How the site reaches it:** a Cloudflare **Hyperdrive** connection named `arpenart-db`, bound as
`HYPERDRIVE` in `wrangler.jsonc`. Hyperdrive holds the password, so neither the code nor the build
ever sees it, and it keeps connections to Neon open, so a save takes milliseconds. Previews have no
database binding, so a preview saves nothing.

**Setting it up (done once):**

1. **Production tables.** In the terminal, in the project folder (the address is typed into a
   hidden prompt, so it is not saved in the shell history):
   ```bash
   read -rs "DATABASE_URL?Production address (direct, no -pooler): " && export DATABASE_URL && echo
   export DB_ALLOW_HOST=<the production host, between @ and />
   npm run db:migrate && npm run db:seed && npm run db:check
   unset DATABASE_URL DB_ALLOW_HOST
   ```
2. **Hyperdrive.** Cloudflare → **Storage & databases** → **Hyperdrive** → **Create configuration**
   *(label may differ)* → name `arpenart-db` → paste the production address (direct, no `-pooler`)
   → **Caching: off** → **Create**. Copy the configuration's **ID**: it is not a secret.
   From the terminal instead, with the address never shown:
   `wrangler hyperdrive create arpenart-db --connection-string="…" --caching-disabled`.
3. Put the ID in `wrangler.jsonc` → `hyperdrive` → `id`, in a pull request. Once merged, the site
   saves orders, and the privacy page says so (the build sees the binding).

All three are done: `arpenart-db` exists, and its ID is in `wrangler.jsonc`. After a new password
in Neon, update the configuration (Hyperdrive → `arpenart-db` → **Settings**), never the code.

**On a developer's computer:** `npm run dev` saves to the database in `.env.local`'s
`DATABASE_URL` (use the Neon `dev` branch, never production). `npm run cf:preview` needs
`CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` set to a local or `dev` address.

## 10. The domain

`arpenart.com` is registered at GoDaddy, and its nameservers are Cloudflare's (`kianchau` and
`teagan.ns.cloudflare.com`), so its DNS is managed in Cloudflare → `arpenart.com` → **DNS**.

- `www.arpenart.com` and `arpenart.com` are **Custom Domains** of the Worker: Cloudflare →
  Workers & Pages → `arpenart` → **Settings** → **Domains & Routes** *(label may differ)*.
  Cloudflare made their DNS records and certificates itself; do not edit those records.
  They are attached in the dashboard, not in `wrangler.jsonc`, and a deploy leaves them as they are.
- The site's address is `SITE_ORIGIN` in `wrangler.jsonc`: `https://www.arpenart.com`.
  `cloudflare/worker.ts` sends every request for `arpenart.com` on to it (308, path kept).
- The Turnstile widget `arpenart` lists `arpenart.com` among its hostnames, which covers `www`.
- Email for the domain (Resend's records) is added in the same **DNS** page.
