// The admin panel's pure parts: run with `npm run admin:test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  hashPassword, checkPassword, passwordProblem, sha256, newToken,
  newLoginCode, loginCodeHash, sameHex, cleanLoginCode,
} from "../lib/server/admin/crypto";
import { adminEmails, emailAllowed, maskEmail } from "../lib/server/admin/invites";
import { canMove, nextStatuses, STATUSES } from "../lib/server/admin/rules";

test("sign-in codes are six digits, all different enough", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 2000; i++) {
    const c = newLoginCode();
    assert.match(c, /^\d{6}$/);
    seen.add(c);
  }
  assert.ok(seen.size > 1990, "a million values: repeats in 2,000 draws are rare");
});

test("a code's hash is bound to the account and to ADMIN_SECRET", async () => {
  const before = process.env.ADMIN_SECRET;
  process.env.ADMIN_SECRET = "x".repeat(40);
  const h = await loginCodeHash(7, "123456");
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.ok(sameHex(h, await loginCodeHash(7, "123456")));
  assert.ok(!sameHex(h, await loginCodeHash(7, "123457")), "another code");
  assert.ok(!sameHex(h, await loginCodeHash(8, "123456")), "another account");
  process.env.ADMIN_SECRET = "y".repeat(40);
  assert.ok(!sameHex(h, await loginCodeHash(7, "123456")), "another secret");
  process.env.ADMIN_SECRET = "short";
  await assert.rejects(loginCodeHash(7, "123456"));
  process.env.ADMIN_SECRET = before;
});

test("a typed code is read with spaces taken out, else refused", () => {
  assert.equal(cleanLoginCode(" 123 456 "), "123456");
  assert.equal(cleanLoginCode("12345"), "");
  assert.equal(cleanLoginCode("1234567"), "");
  assert.equal(cleanLoginCode("12a456"), "");
  assert.equal(cleanLoginCode(undefined), "");
});

test("only the emails in ADMIN_EMAILS may sign in", () => {
  const before = process.env.ADMIN_EMAILS;
  process.env.ADMIN_EMAILS = " Yasha@Example.com, vardan@example.com ,not-an-email, arpine@example.am";
  assert.deepEqual(adminEmails(), ["yasha@example.com", "vardan@example.com", "arpine@example.am"]);
  assert.ok(emailAllowed("YASHA@example.com"));
  assert.ok(emailAllowed("arpine@example.am"));
  assert.ok(!emailAllowed("someone@example.com"));
  assert.ok(!emailAllowed(""));
  process.env.ADMIN_EMAILS = "";
  assert.deepEqual(adminEmails(), []);
  assert.ok(!emailAllowed("yasha@example.com"), "unset = nobody");
  process.env.ADMIN_EMAILS = before;
  assert.equal(maskEmail("yasha@gmail.com"), "y…@gmail.com");
});

test("password hash accepts the right password only", async () => {
  const h = await hashPassword("correct horse battery");
  assert.match(h, /^pbkdf2-sha256\$100000\$[\w-]+\$[\w-]+$/);
  assert.equal(await checkPassword("correct horse battery", h), true);
  assert.equal(await checkPassword("correct horse batterY", h), false);
  assert.equal(await checkPassword("anything", null), false);
  assert.equal(await checkPassword("anything", "garbage"), false);
  assert.equal(await checkPassword("anything", "pbkdf2-sha256$100000$!!$??"), false);
  assert.notEqual(await hashPassword("same"), await hashPassword("same"), "salted");
  // a hash is checked with the rounds it names; rounds a Worker cannot run are refused
  const [, , salt, hash] = h.split("$");
  assert.equal(await checkPassword("correct horse battery", `pbkdf2-sha256$200000$${salt}$${hash}`), false);
  assert.equal(await checkPassword("correct horse battery", `pbkdf2-sha256$50000$${salt}$${hash}`), false);
});

test("password rules", () => {
  assert.match(passwordProblem("short", "short", "a@b.am") ?? "", /12/);
  assert.match(passwordProblem("long enough pass", "long enough pasz", "a@b.am") ?? "", /not the same/);
  assert.match(passwordProblem("arpine-is-great-1", "arpine-is-great-1", "arpine@x.am") ?? "", /email/);
  assert.equal(passwordProblem("a good long password", "a good long password", "arpine@x.am"), null);
  // a short email name forbids nothing: "a@…" must still allow passwords with an "a"
  assert.equal(passwordProblem("a good long password", "a good long password", "a@arpenart.am"), null);
  assert.equal(passwordProblem("jolly good long password", "jolly good long password", "jo@x.am"), null);
});

test("tokens are random and hash to 64 hex", async () => {
  const a = newToken();
  assert.notEqual(a, newToken());
  assert.match(a, /^[\w-]{43}$/);
  assert.match(await sha256(a), /^[0-9a-f]{64}$/);
  assert.equal(await sha256("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

test("status rules", () => {
  assert.deepEqual(nextStatuses("received", "helper"), ["confirmed", "cancelled"]);
  assert.ok(canMove("paid", "sent", "helper"));
  assert.ok(canMove("paid", "collected", "helper"));
  assert.ok(!canMove("received", "paid", "owner"), "no jumping");
  assert.ok(!canMove("done", "received", "owner"), "done is final");
  assert.ok(!canMove("cancelled", "received", "helper"), "only the owner reopens");
  assert.ok(canMove("cancelled", "received", "owner"));
  for (const s of STATUSES) assert.ok(!canMove(s, s, "owner"), `${s} to itself`);
});
