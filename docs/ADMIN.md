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
- **Team** (owner only): invite helpers, turn accounts off or on, change roles.
- **Activity** (owner only): every sign-in, failed sign-in, lock and team change.
- **My account:** change your password, make new recovery codes, sign out other devices.

Products, prices and pictures are not edited here yet. That is the next step. Until then they change in the code (`docs/OWNER-HANDBOOK.md`).

## Owners and helpers

| | Owner | Helper |
|---|---|---|
| Dashboard, orders, messages | yes | yes |
| Change an order's status, total, payment, tracking, note | yes | yes |
| Reopen a cancelled order | yes | no |
| Download orders as CSV | yes | no |
| Remove a buyer's personal details (privacy request) | yes | no |
| Team and Activity | yes | no |

There is always at least one owner. The last owner can't be turned off or made a helper.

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

## Signing in

1. Go to `/admin`, then write your email and password.
2. Open your authenticator app (Google Authenticator, Microsoft Authenticator, …) and write the 6-digit code for ArpenArt.

**What protects it:**

- **Passwords are never stored.** Only a salted PBKDF2-SHA256 hash is kept.
- **The app code is a second lock.** A stolen password alone doesn't open the panel. The app's key is stored encrypted with `ADMIN_SECRET`.
- **Wrong tries lock the account.** After 5 wrong passwords or codes in a row, the account is locked for 15 minutes. One internet connection may try only 10 times in 15 minutes.
- **The error says nothing about the account.** The sign-in form gives the same answer whether or not an email has an account.
- **Sessions end on their own.** A sign-in ends after 12 hours unused, and after 7 days in any case. Changing your password signs out your other devices.
- **Other sites can't use your sign-in.** The cookie (`__Host-ap_admin`) can't be read by scripts, and forms on other sites can't send it. A link to the panel (from an email, for example) opens it signed in.
- **Nothing is cached or indexed.** The panel's pages are never cached and never shown in search engines.
- **Every change is recorded.** Order changes are in each order's history, with the admin's name. Sign-ins and team changes are in Activity.

## The first owner (done once)

The panel needs two things on Cloudflare:

- **the database tables:** the migration `prisma/migrations/20261213120000_admin`;
- **`ADMIN_SECRET`:** a Worker secret of at least 32 random characters.

Make the secret without showing it, from the project folder:

```sh
openssl rand -base64 48 | npx wrangler secret put ADMIN_SECRET
```

Then `/api/health` shows `"admin": true`.

Then make the owner's setup link. Run this on the developer's computer, with `DATABASE_URL` pointing at the production database:

```sh
npm run admin:invite -- --email arpine@example.com --name Arpine
```

It prints a link. **The link is a key: send it only to that person.** It works once, for 48 hours. The person opens it and:

1. chooses their own password (at least 12 characters);
2. scans the QR code with the authenticator app (or types the setup key shown under it);
3. writes the 6-digit code from the app;
4. **saves the 10 recovery codes** on paper or in a password manager (they're shown only once);
5. signs in.

## Inviting helpers

**Team → Invite someone.** Write their email and name, and choose Helper or Owner.

- If the shop's email is set up (a verified sender in Resend), the link is emailed to them.
- The owner always sees the link once too, to send another way.
- The name is shown in order history, so use a real short name.

## When something goes wrong

**Lost phone:**
1. Sign in with a recovery code instead of the app code. Each code works once.
2. Ask an owner for **New setup link** (Team) to set up the new phone.

**Forgot password:** an owner presses **New setup link** beside your name. Your old password keeps working until you use the link.

**The only owner lost the password or all recovery codes:** a developer runs `npm run admin:invite` again with that email. For an existing account it makes a reset link; the name and role stay.

**Someone left:** **Team → Turn off.** They're signed out everywhere at once, and their name stays in the order histories.

**A buyer asks to delete their data:** on the order, **Remove the buyer's details** (owner only). Type the order number to confirm. The name, email, phone, address, notes and tracking are deleted for good. The items and totals stay for the accounts.

**Changing `ADMIN_SECRET`:** everyone's authenticator stops working. Every admin then needs a new setup link. Only do this if the secret leaked.

## For developers

**Code:**
- `app/admin/` — the pages and server actions. Each action checks the session and the role again.
- `lib/server/admin/` — crypto, sessions, rules, queries.
- `middleware.ts` — redirects to login when there is no cookie at all.

**Forms (`app/admin/ui.tsx`):**
- Buttons stay disabled until the page's script runs. A form sent before that would reach OpenNext as a plain post, which gives an error page.
- After a successful change the page loads again in full, and the "Saved" sentence is shown at the top. Don't use `revalidatePath` or `router.refresh()` here: on Workers they sometimes left the old page on screen, though the change was saved.
- Forms that show a setup link or recovery codes do not reload, so the person can copy them.

**Tests:**
- `npm run admin:test` checks the crypto against the RFC 6238 test values, and the status rules.
- `npm run smoke` checks `/admin` from the outside.

**Local work:**
- Set `ADMIN_SECRET` in `.env.local`, then make a link with `npm run admin:invite -- --base http://localhost:4000 …`.
- **`npm run dev`** uses a plain `ap_admin` cookie, so it works on http://localhost.
- **The Worker preview** runs as production and uses the `__Host-` cookie, which a browser only accepts over https. Run it with `npx wrangler dev --local-protocol https` and put `ADMIN_SECRET` in a `.dev.vars` file. Both files are git-ignored.
