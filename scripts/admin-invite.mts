// MAKES A SETUP LINK FOR THE ADMIN PANEL, from a terminal: for the first
// owner (before anyone can sign in to invite others), or for an owner who
// lost their password. Inside the panel, owners invite people from Team.
//
//   npm run admin:invite -- --email arpine@example.com --name Arpine
//   npm run admin:invite -- --email … --name … --role helper
//
// The database is DATABASE_URL (from the environment, else .env.local). The
// link is printed here, once: it is a key, so send it only to that person.
// Whoever opens it chooses their own password; nobody else ever sees it. If
// the email already has an account, the link is a password reset and the
// account keeps its name and role.
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { Client } from "pg";
import { cleanEmail, cleanName, createInvite, emailOk } from "../lib/server/admin/invites";

// THE LINK WORKS ONLY FOR AN EMAIL IN ADMIN_EMAILS on the site. That list is a
// Worker secret this script cannot read, so it only reminds.

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    name: { type: "string" },
    role: { type: "string", default: "owner" },
    base: { type: "string", default: process.env.SITE_ORIGIN || "https://www.arpenart.com" },
  },
});

function fail(msg: string): never {
  console.error(msg);
  process.exit(1);
}

const email = cleanEmail(values.email);
const name = cleanName(values.name);
const role = values.role === "helper" ? "helper" : values.role === "owner" ? "owner" : fail("--role must be owner or helper");
if (!emailOk(email)) fail("Give --email with a valid address.");
if (!name) fail("Give --name (1 to 40 characters, no @). It is shown in order history.");
const base = String(values.base).replace(/\/+$/, "");
if (!/^https?:\/\/[^/]+$/.test(base)) fail("--base must look like https://www.arpenart.com");

if (!process.env.DATABASE_URL && existsSync(resolve(".env.local"))) process.loadEnvFile(resolve(".env.local"));
const url = process.env.DATABASE_URL?.trim();
if (!url) fail("DATABASE_URL is not set.");
// only the host is shown, never the password in the address
console.log(`Database: ${new URL(url).hostname}`);

const c = new Client({ connectionString: url, connectionTimeoutMillis: 10_000 });
c.on("error", () => {});
try {
  await c.connect();
  await c.query("BEGIN");
  const existing = await c.query<{ name: string; role: "owner" | "helper" }>("SELECT name, role FROM admins WHERE email = $1", [email]);
  const who = existing.rows[0] ?? { name, role };
  const path = await createInvite(c, { email, name: who.name, role: who.role, createdById: null });
  await c.query("INSERT INTO admin_events (admin_id, kind, detail) VALUES (NULL, 'invite', $1)", [
    `${existing.rows[0] ? "reset link" : `${who.role} invite`} for ${who.name}, from the terminal`,
  ]);
  await c.query("COMMIT");
  console.log(existing.rows[0] ? `Password reset link for ${who.name} (${who.role}):` : `Setup link for ${who.name} (${who.role}):`);
  console.log(`\n  ${base}${path}\n`);
  console.log("It works once, for 48 hours. Send it only to that person.");
  console.log(`It works only if ${email} is in ADMIN_EMAILS on the site.`);
} catch (e) {
  await c.query("ROLLBACK").catch(() => {});
  const code = (e as { code?: string }).code;
  fail(code === "42P01" ? "The admin tables are missing: run the database migration first." : `Failed (${code ?? "connection"}).`);
} finally {
  await c.end().catch(() => {});
}
