# The database

Postgres, managed with [Prisma](https://www.prisma.io/docs/orm/v7) 7. **The website saves orders and
contact messages here** (`lib/server/db.ts`, plain SQL through `pg`, reached through Cloudflare
Hyperdrive: `docs/CLOUDFLARE.md` §9). Pages, the cart and the price checks still read `lib/content.ts`
and the JSON files; `db:seed` copies them into the product tables.

Every Prisma package is pinned to the **same exact version**. A plain `npm install prisma` can fetch
another major version. Until the site uses the database, all of them are development tools.

## Commands

They need Node 22 (`nvm use`). To start a database to try them on, see *A test database in Docker*.

| Command | What it does | Why |
| --- | --- | --- |
| `npm run db:generate` | Builds the Prisma client into `prisma/generated/` (not in git). Needs no database. | The import needs it. Run it after `npm install` and after every schema change. |
| `npm run db:migrate` | Applies the migrations that have not run yet | Creates or updates the tables. It never resets data. |
| `npm run db:seed` | Adds the shop data that is missing | It never overwrites a value, so edits are safe. |
| `npm run db:check` | Compares the project with the database. Changes nothing; exits 1 if they differ. | Shows what was edited, or what is new in the project |
| `npm run db:studio` | Opens the tables in a browser | To look at the data. **It can also edit it**, so take care. |
| `npm run db:typecheck` | Type-checks these scripts | The site's own type check leaves them out, so CI needs no generated client. |

A new database needs `db:generate`, `db:migrate`, `db:seed` and `db:check`, in that order.

## A test database in Docker

Docker Desktop must be running. It needs no other Postgres.

| Command | What it does |
| --- | --- |
| `npm run db:up` | Starts Postgres 18 and waits until it is ready |
| `npm run db:down` | Stops it and **keeps the data** |

Its address is `localhost:5440`, and only this computer can connect. To use it, set this in the
terminal. It replaces the address in `.env.local`, for that terminal only:

```bash
export DATABASE_URL="postgresql://arpenart:local@localhost:5440/arpenart_test"
```

In PowerShell: `$env:DATABASE_URL = "postgresql://arpenart:local@localhost:5440/arpenart_test"`

Then set it up as below. To run SQL: `docker exec -it arpenart-db psql -U arpenart -d arpenart_test`

To start again with an empty database, run `npm run db:down`, then
`docker volume rm arpenart_db-data`. **That deletes all the test data.**

Always use the npm commands, never `docker compose` directly. On its own, Compose reads the project's
`.env`, and an error about a line in that file can print a secret. The npm commands give it the empty
`compose.env` instead.

## Which database

Set these in `.env.local`. `.env` is not read by these commands.

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | **Secret.** The connection string. |
| `DB_ALLOW_HOST` | The exact host of the one remote database the commands may use. For Neon, leave out `-pooler`. Not needed for a database on this computer. |

`db-url.ts` checks the address before any connection:

- A remote database is refused unless `DB_ALLOW_HOST` names its host.
- `migrate dev`, `migrate reset` and `db push` can erase data, so they work **only on the Docker test
  database** (`arpenart_test` on port 5440). A host name alone is not trusted: a tunnel on this computer
  can lead to the real database.
- Every other database, remote or on this computer, gets only `migrate deploy`, `migrate status`,
  `migrate resolve`, `migrate diff`, the import, the check and Studio. **Studio can change and delete
  rows**; the import only adds missing rows.
- Neon's pooled address is changed to the direct one, which migrations need.
- The server's certificate is always checked on a remote database.
- Messages show the host and the database name, never the password.

Use a Neon **branch** for testing. A branch copies its parent's data, so create it before the parent
holds any real orders, or buyers' details will be copied too.

## The tables

```
categories ──< products ──< variants ──< stock_movements
                  │             └──< order_lines (optional)
artworks ──< products (optional)

categories / products / artworks ──< images ──< image_files
             (each image has exactly one owner)

customers ──< orders ──< order_lines ──< stock_movements (optional)
    │            ├──< order_events
    │            └──< notifications
    └──< contact_messages ──< notifications

towns ──< stockists          on their own: delivery_options, catalogue_changes, used_links

admins ──< admin_sessions
   ├──< admin_recovery_codes
   ├──< admin_events
   └──< admin_invites (who made it)
```

`──<` means "one has many". Prisma keeps its own history in `_prisma_migrations`.

| Table | One row is |
| --- | --- |
| `categories` | a product type and its usual price |
| `artworks` | one of Arpine's 57 illustrations |
| `products` | one design or item. Category **and** code name it: magnet 05 and keychain 05 are different. |
| `variants` | what a buyer buys. Every product has at least one. |
| `images`, `image_files` | a picture, and each of its sizes. The files stay in `public/`. |
| `stock_movements` | one change to a count |
| `catalogue_changes` | one edit made in the admin page |
| `customers` | one email address, and nothing else |
| `orders`, `order_lines` | an order and its lines, with their words and prices copied |
| `order_events` | one step in an order's history |
| `contact_messages` | one message from the contact form |
| `notifications` | one email or webhook, and whether it went |
| `delivery_options` | one way to receive an order |
| `towns`, `stockists` | a town, and a shop there that sells Arpine's work |
| `used_links` | a sign-in link that was used, so it works only once |
| `admins` | one person who can sign in to `/admin`: owner or helper, a password hash, the encrypted authenticator key |
| `admin_sessions` | one signed-in browser (only the cookie's SHA-256) |
| `admin_invites` | a one-time setup or reset link (only its SHA-256) |
| `admin_recovery_codes` | one recovery code for a lost phone (only its SHA-256) |
| `admin_events` | one sign-in, failed sign-in, lock or team change |

The view **`sellable_variants`** gives each variant's final price and availability (`on_sale`,
`sold_out`, `soon` or `hidden`).

### Rules to know

- **Money is whole dram.** No price means "Price in Arpine's reply".
- **`price_mode`** decides a variant's price: `category` (the category's price, if it has one), `fixed`
  (its own) or `on_request` (none).
- **An old order never changes.** Its lines hold copies. `variant_id` only says which item it was, and is
  empty when the line names no exact item, which the order rules allow.
- **Matching a cart line:** look for the exact `category_slug`, `cart_art` and `cart_variant`, using `''`
  for an empty value. The postcard page sends a picture's number even with the full set. So if a
  `Full series set` line finds nothing, look again with an empty `cart_art`, and keep the picture's
  number on the order line. Never guess any other match.
- **Stock changes only by adding a `stock_movements` row.** The database then updates the count itself.
  It refuses direct edits, counts below zero, and changes to old movements. To fix a mistake, add a
  `correction`. Everything starts as `made_to_order`, which is not counted.
- **Hide or archive; do not delete.** The next import would add a deleted row again.
- **Anonymise an order instead of deleting it.** Clear every personal field and set `anonymised_at` in
  one update. The database refuses it if anything personal is left, and the totals stay. Then delete
  the `customers` row if nothing else uses it.
- **Delivery prices are placeholders** until Arpine confirms them (`price_confirmed`).

## Where the data comes from

`shop-data.ts` reads `lib/content.ts`, `lib/products.json` and `lib/artworks.json`, so nothing is typed
twice. **A row in `products.json` is a picture, not always a product**: twelve scarf photographs show
three designs.

Before anything is written, it checks that:

- the number of rows in the main tables is the expected one (`EXPECTED`); when the catalogue changes on
  purpose, update those numbers;
- the site's own order rules accept every variant;
- every picture exists in `public/`, and every picture in the JSON files is included (except the About
  page's).

The import is one transaction: it happens completely or not at all.

## Changing the tables

**Never edit a migration that has been applied anywhere shared.** Add a new one:

1. Point `DATABASE_URL` at an empty database on this computer (the Docker one will do), and run
   `npm run db:migrate`.
2. Change `schema.prisma`.
3. Run `npx prisma migrate dev --create-only --name <what_changes>`. It writes the SQL and does not
   apply it.
4. **Read that SQL.** The `*_rules` migration has the checks, stock triggers and the view, which Prisma
   does not know about. Remove anything that drops them by mistake. If a column that the view uses has
   to change, drop the view first and create it again at the end.
5. Run `npx prisma migrate dev` to apply it, then `npm run db:generate`, `db:seed`, `db:check` and
   `db:typecheck`.
6. Check that the view, the 4 triggers and the checks are still there:
   ```sql
   select count(*) from pg_views where schemaname = 'public';                -- 1
   select count(*) from pg_trigger where not tgisinternal;                   -- 4
   select count(*) from pg_constraint
    where contype = 'c' and connamespace = 'public'::regnamespace;           -- 28
   ```
   Update these numbers here if you add or remove a rule on purpose.
7. Run `npm run db:migrate` on the test branch first, and on the real database only after that.

## When a migration fails part way

`migrate deploy` then stops every later run with error P3009. Do not edit `_prisma_migrations` by hand.

1. Look at what the migration did: part of it may be in the database. Undo that part in the SQL
   Editor, on the same branch.
2. When nothing of it is left, run `npx prisma migrate resolve --rolled-back <migration name>`.
3. Fix the problem in a **new** migration, test it on the test branch, then run `npm run db:migrate`.
4. Only if the change really did complete, use `--applied <migration name>` instead.

## What the website writes

`lib/server/db.ts` adds rows and changes none: `customers` (the email only), `orders`, `order_lines`,
one `order_events` row (`created`, actor `site`) per order, and `contact_messages`. A line's
`variant_id` follows *Matching a cart line* above. It does not use the Prisma client: that client is
not yet proven inside a Cloudflare Worker, and `pg` is. **A change to these tables must be matched in
that file's SQL.**

The admin panel (`docs/ADMIN.md`, code in `lib/server/admin/` and `app/admin/`) also uses `pg`. It
reads every table above. It changes `orders` (status, totals, payment, tracking, note,
anonymising) and `contact_messages` (status, anonymising). It adds `order_events` with the admin's
name as actor. It writes the `admin_*` tables.

Still to do:

- **How long data is kept.** Arpine decides; the privacy page promises nothing until she does.
- Rows in `notifications` (which emails went out) are not written yet.
- Add a way to delete rows from `used_links` after they expire.
