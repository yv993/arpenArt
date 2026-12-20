# The admin panel

The admin panel is at **www.arpenart.com/admin**. It works on a phone and on a computer.

**What it does:**

- **Dashboard:**
  - what is waiting (new orders, confirmed but not paid, paid but not sent, new messages, emails that failed);
  - orders and income this month and last month;
  - a chart of orders per day;
  - the most ordered items.
- **Orders:**
  - search, and tabs by status;
  - each order shows the buyer, the delivery, the items with pictures, the totals, the history, and the emails sent;
  - change the status, write the final total, the payment method, the tracking number and a private note.
- **Messages:** what people sent through the contact form. Reply by email, then mark the message replied or archived.
- **Products:** change the shop's lines and items: names, texts, prices, sold out, hidden, pictures, and new items. See [Products](#products).
- **Team** (owner only): invite helpers, turn accounts off or on, change roles.
- **Activity** (owner only): every sign-in, failed sign-in, code sent, lock and team change.
- **My account:** change your password, sign out other devices.

## Owners and helpers

| | Owner | Helper |
|---|---|---|
| Dashboard, orders, messages | yes | yes |
| Change an order's status, total, payment, tracking, note | yes | yes |
| Products | yes | yes |
| Reopen a cancelled order | yes | no |
| Download orders as CSV | yes | no |
| Remove a buyer's personal details (privacy request) | yes | no |
| Team and Activity | yes | no |

There is always at least one owner. The last owner can't be turned off or made a helper.

## Who may sign in: `ADMIN_EMAILS`

Only the emails in the Worker secret **`ADMIN_EMAILS`** can ever use the panel. It is a list separated by commas:

```
ADMIN_EMAILS=first@example.com,second@example.com,third@example.com
```

- It is checked when someone signs in, when a setup link is used, when an owner invites someone, and on every page of the panel.
- An email that is not in the list gets the same answer as a wrong password. An account whose email is removed from the list is closed at once.
- **No list means no panel.** `/api/health` then shows `"admin": false`.
- It holds personal emails, so it is a secret, not a value in `wrangler.jsonc`. The owner types it:

```sh
npx wrangler secret put ADMIN_EMAILS
```

## Order statuses

| Status | Meaning | Next |
|---|---|---|
| Waiting | The order came from the site | Confirmed, or Cancelled |
| Confirmed | Arpine agreed the final total with the buyer | Paid, or Cancelled |
| Paid | The money arrived | Sent, Collected, or Cancelled |
| Sent / Collected | It left by post or courier, or the buyer picked it up | Done |
| Done | Finished | — |
| Cancelled | Not going ahead | Only an owner can reopen it (back to Waiting) |

- **Confirming** asks for the final total. Lines without a price on the site ("Price in Arpine's reply") are added here.
- **"Pending"** on the dashboard means Waiting plus Confirmed.
- **Income** counts paid, sent, collected and done orders. It uses the final total, or the site's total when no final total was written.

## The first time, and a forgotten password

Nobody needs an invite. Each person in `ADMIN_EMAILS` sets up their own account:

1. Go to `/admin`, write your email and press **Continue**.
2. The first time, the page says **Check your email**, and the site emails you an invitation. Open its link. It works once, for 1 hour.
3. Write your name (it is shown in the histories). Choose a password of at least 12 characters and write it again.
4. Press **Sign in**. You land on the password page (the email is remembered for 1 hour), then the emailed code (below).

- No invitation? Look in spam, then press **Send the invitation again** (once a minute). A new link replaces the old one. **Use another email** goes back to step 1.
- Every email without a working account sees the same **Check your email** page: a first-timer, a stranger, a turned-off account. Only an email in `ADMIN_EMAILS` with no password yet is sent the invitation.
- An email that already has a password gets the password page instead. So the page shows which emails have a working account (the owner accepted this on 2026-12-20). The password, the emailed code and the lock still guard the panel.
- A new account made this way is an **owner**. An existing account keeps its role and name.

**Forgot your password:** on the password page press **Send me a reset link**. The page confirms where it was sent. Open the link and choose a new password. The old password keeps working until the link is used. Using it signs you out on every device. (`/admin/setup` also sends a link to any email you write there.)

## Signing in

1. Go to `/admin`, write your email and press **Continue**.
2. Write your password and press **Continue**.
3. A 6-digit code is sent to your email. Write it and press **Sign in**.

No mail? Look in spam, then press **Send a new code** (once a minute at most). A new code replaces the old one. **Use another email** goes back to step 1.

**What protects it:**

- **Passwords are never stored.** Only a salted PBKDF2-SHA256 hash is kept.
- **Only the inbox's owner can set a password.** The link to set one is emailed to that address.
- **The emailed code is a second lock.** A stolen password alone doesn't open the panel.
  - The code works for 10 minutes, and only once.
  - Only the browser that wrote the password can use it.
  - It is stored only as an HMAC with `ADMIN_SECRET`, never as the 6 digits.
- **Only the listed emails** (`ADMIN_EMAILS`) can sign in at all.
- **Wrong tries lock the account.** After 5 wrong passwords or codes in a row, the account is locked for 15 minutes. One internet connection may try only 10 times in 15 minutes.
- **The error says nothing about the account.** A wrong password, an unknown email and a locked account all get the same answer.
- **Sessions end on their own.** A sign-in ends after 12 hours unused, and after 7 days in any case. Changing your password signs out your other devices.
- **Other sites can't use your sign-in.** The cookie (`__Host-ap_admin`) can't be read by scripts, and forms on other sites can't send it. A link to the panel (from an email, for example) opens it signed in.
- **Nothing is cached or indexed.** The panel's pages are never cached and never shown in search engines.
- **Every change is recorded.** Order changes are in each order's history, product changes on each line's page, both with the admin's name. Sign-ins and team changes are in Activity.

## Setting it up (done once)

The panel needs these on Cloudflare:

- **the database tables:** the migrations `prisma/migrations/20261213120000_admin` and `20261214120000_admin_email_code_catalogue`;
- **`ADMIN_SECRET`:** a Worker secret of at least 32 random characters;
- **`ADMIN_EMAILS`:** the list above;
- **email that can reach anyone:** `RESEND_API_KEY`, and `MAIL_FROM` on a domain verified in Resend (`/api/health` shows `"buyerCopy": true`). Without a verified domain, Resend only delivers to its own account's inbox, so nobody else gets a sign-in code.

Make the secret without showing it, from the project folder:

```sh
openssl rand -base64 48 | npx wrangler secret put ADMIN_SECRET
```

Then `/api/health` shows `"admin": true`.

Then each person sets up their own account at `/admin/setup` ([above](#the-first-time-and-a-forgotten-password)).

If email does not work yet, a developer can make a setup link by hand, with `DATABASE_URL` pointing at the production database:

```sh
npm run admin:invite -- --email arpine@example.com --name Arpine
```

It prints a link. **The link is a key: send it only to that person.** It works once, for 48 hours, and only for an email in `ADMIN_EMAILS`.

## Inviting someone

Usually not needed: anyone in `ADMIN_EMAILS` can set up their own account. An owner can still invite someone, for example as a **helper**:

**Team → Invite someone.** Write their email and name, and choose Helper or Owner. The email must be in `ADMIN_EMAILS`.

- The link is emailed to them.
- The owner always sees the link once too, to send another way.
- The name is shown in order and product history, so use a real short name.

## Products

**Products** lists every line of the shop. Open a line to change it. **Every change shows on the site within about a minute.** Orders always use the newest prices at once.

**A line:**
- **Name** and **short text** (under the name in the shop).
- **Price** in dram, or **Price in Arpine's reply** (no price on the site; it is agreed when confirming).
- **Status:** On sale, or Available soon. A line that is "soon" in the code can't be put on sale here: it needs its page built first.
- **Option prices** (for example the scarves' Silk square and Bandana). Empty means the line's price.
- **Cover picture:** the picture on the line's tile in the shop.

**An item** (open it in the list):
- **Name**, and its **own price** (empty means the option's or the line's price).
- **Sold out:** shown, but can't be ordered.
- **Hidden:** not shown, and can't be ordered.
- **Upload new picture.**

**Which price counts:** the item's own price, then the option's price, then the line's price.

**Add a new item:** a name and a picture. It gets the next number and the line's price. This is possible for magnets, bookmarks and 3D stickers. A new item can be removed again; an order that has it keeps it.

**Back to original** appears beside anything changed here. It brings back the value from the code.

**What can't be changed here:**
- adding a new line;
- the names of sticker sheets and Armenia Eternal pieces;
- the postcards' pictures (they are Arpine's illustrations, used across the whole site);
- the delivery choices and their prices (`docs/OWNER-HANDBOOK.md`).

**Pictures:**
- JPEG, PNG or WebP, from a phone or a computer.
- The browser makes the two sizes the shop needs (1600 px and 480 px) before sending, so a large photo is fine. Safari makes PNG or JPEG instead of WebP; that is fine too.
- The old picture is kept, so **Back to original** works.

**History:** the bottom of each line's page shows the last 30 changes: who, when, what was there before, and what it became.

## When something goes wrong

**No sign-in code arrives:**
1. Look in spam. Press **Send a new code**.
2. Look at `/api/health`: `"buyerCopy": true` means the email setup is right.
3. Look at Resend's dashboard for the mail and its error.

**Email is down (Resend, or the domain):** nobody can sign in until it works again. The shop itself keeps working, and orders still reach Arpine as before. There is no way around the code on purpose: that is what keeps a stolen password useless.

**Forgot password:** `/admin/setup` → write your email → open the link. Or an owner presses **New setup link** beside your name.

**Email is down and someone must get in:** a developer runs `npm run admin:invite` with that email. For an existing account it makes a reset link; the name and role stay. Signing in after that still needs the emailed code, so email must work again first.

**Someone left:** **Team → Turn off**, and take their email out of `ADMIN_EMAILS`. Turned off, they can't get a new link either. They're signed out everywhere at once, and their name stays in the histories.

**A buyer asks to delete their data:** on the order, **Remove the buyer's details** (owner only). Type the order number to confirm. The name, email, phone, address, notes and tracking are deleted for good. The items and totals stay for the accounts.

**A product change looks wrong:** open the line, press **Back to original** beside it. The history shows what was there before.

**The database is down:** the shop keeps working. It shows the last product changes it read, or, right after a deploy, the values from the code.

**Changing `ADMIN_SECRET`:** codes already sent stop working; press **Send a new code**. Passwords and sessions keep working. Only do this if the secret leaked.

## For developers

**Code:**
- `app/admin/` — the pages and server actions. Each action checks the session and the role again.
- `lib/server/admin/` — crypto, sessions, rules, queries, the `ADMIN_EMAILS` list.
- `middleware.ts` — redirects to login when there is no cookie at all; makes an unknown `/shop/<slug>` a real 404.

**Products:**
- The changes are rows in `catalogue_edits` (scope, key, field, value). The code's catalogue (`lib/content.ts`, `lib/products.json`) stays the base. A change equal to the code's value removes the row.
- `lib/catalogue.ts` `applyEdits()` puts the rows onto the code's objects, the same way on the server and in the browser (`components/CatalogueSync.tsx`).
- `lib/server/catalogue.ts` `catalogue()` reads the rows once a minute per Worker, and marks the page as made per visit. Call it before reading the catalogue on the server. The order route reads them fresh (`{ fresh: true }`).
- Uploaded pictures go to R2 (`MEDIA`) as `uploads/<sha256>.<ext>`, and `cloudflare/worker.ts` serves `/uploads/*` with a one-year cache. On `npm run dev` they go to `.uploads-dev/` (git-ignored).
- An added item also gets `products` and `variants` rows, so its order lines link to the catalogue like the others.

**Forms (`app/admin/ui.tsx`):**
- Buttons stay disabled until the page's script runs. A form sent before that would reach OpenNext as a plain post, which gives an error page.
- After a successful change the page loads again in full, and the "Saved" sentence is shown at the top. Don't use `revalidatePath` or `router.refresh()` here: on Workers they sometimes left the old page on screen, though the change was saved.
- Forms that show a setup link do not reload, so the person can copy it.

**Tests:**
- `npm run admin:test` checks the sign-in codes, the `ADMIN_EMAILS` list, passwords, tokens and the status rules.
- `npm run smoke` checks `/admin` and the shop from the outside.

**Local work:**
- Set `ADMIN_SECRET` and `ADMIN_EMAILS` in `.env.local`, then make a link with `npm run admin:invite -- --base http://localhost:4000 …`.
- **`npm run dev`** uses a plain `ap_admin` cookie. With no `RESEND_API_KEY`, the sign-in code and the setup link are printed in the server log instead of being emailed.
- **The Worker preview** runs as production and uses the `__Host-` cookie. Chrome accepts it on http://localhost; other browsers may need `npx wrangler dev --local-protocol https`. Put the settings in a `.dev.vars` file. A test mail server can stand in for Resend with `RESEND_API_BASE`. Both files are git-ignored.
