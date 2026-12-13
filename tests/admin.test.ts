// The admin panel's pure parts: run with `npm run admin:test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  base32, unbase32, totpAt, checkTotp, hashPassword, checkPassword, passwordProblem,
  sha256, newToken, newRecoveryCodes, normaliseRecovery, looksLikeRecovery, seal, unseal,
} from "../lib/server/admin/crypto";
import { canMove, nextStatuses, STATUSES } from "../lib/server/admin/rules";

// RFC 6238 appendix B: the SHA-1 key is the ASCII "12345678901234567890"
const RFC_KEY = new TextEncoder().encode("12345678901234567890");
const RFC: [number, string][] = [
  [59, "94287082"],
  [1111111109, "07081804"],
  [1111111111, "14050471"],
  [1234567890, "89005924"],
  [2000000000, "69279037"],
  [20000000000, "65353130"],
];

test("TOTP matches the RFC 6238 test values", async () => {
  for (const [t, want] of RFC) assert.equal(await totpAt(RFC_KEY, Math.floor(t / 30), 8), want, `t=${t}`);
});

test("base32 round trip, and the RFC key's known base32 form", () => {
  assert.equal(base32(RFC_KEY), "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  assert.deepEqual(unbase32("gezd gnbv-gy3tqojqgezdgnbvgy3tqojq"), RFC_KEY);
});

test("checkTotp accepts now and one step either side, refuses two steps off", async () => {
  const key = base32(RFC_KEY);
  const ms = 1111111111_000;
  const step = Math.floor(1111111111 / 30);
  const code = (s: number) => totpAt(RFC_KEY, s);
  assert.equal(await checkTotp(key, await code(step), ms), step);
  assert.equal(await checkTotp(key, await code(step - 1), ms), step - 1);
  assert.equal(await checkTotp(key, await code(step + 1), ms), step + 1);
  assert.equal(await checkTotp(key, await code(step - 2), ms), null);
  assert.equal(await checkTotp(key, "12345", ms), null);
  assert.equal(await checkTotp(key, "abcdef", ms), null);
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

test("recovery codes", () => {
  const codes = newRecoveryCodes();
  assert.equal(codes.length, 10);
  assert.equal(new Set(codes).size, 10);
  for (const c of codes) assert.ok(looksLikeRecovery(c), c);
  assert.equal(normaliseRecovery(" K7M2P-X9Q4R "), "k7m2px9q4r");
  assert.equal(looksLikeRecovery("123456"), false);
});

test("seal and unseal, bound to purpose and secret", async () => {
  const before = process.env.ADMIN_SECRET;
  process.env.ADMIN_SECRET = "x".repeat(40);
  const s = await seal("JBSWY3DPEHPK3PXP");
  assert.equal(await unseal(s), "JBSWY3DPEHPK3PXP");
  assert.equal(await unseal(s, "other"), null);
  process.env.ADMIN_SECRET = "y".repeat(40);
  assert.equal(await unseal(s), null);
  process.env.ADMIN_SECRET = before;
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
