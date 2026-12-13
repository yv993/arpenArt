// ============================================================================
// THE ADMIN PANEL'S CRYPTOGRAPHY, with WebCrypto only, so the same code runs
// in Node (dev, tests, scripts) and in a Cloudflare Worker.
//
//  · PASSWORDS: PBKDF2-SHA256, 100,000 rounds, a 16-byte random salt. 100,000
//    is the most a Worker allows (it refuses more), so it is the ceiling here.
//    The stored text names the algorithm and the rounds: a hash is checked
//    with the rounds it was made with, and a stronger scheme needs a new
//    algorithm name next to this one.
//  · AUTHENTICATOR CODES: TOTP (RFC 6238): HMAC-SHA1, 30 s, 6 digits — what
//    Google Authenticator and every other app expects.
//  · THE AUTHENTICATOR KEY is stored AES-GCM encrypted with a key derived
//    (HKDF) from ADMIN_SECRET, so a copy of the database alone cannot make
//    codes.
//  · TOKENS (cookies, setup links) are 32 random bytes; only their SHA-256 is
//    stored.
// ============================================================================

const enc = new TextEncoder();
const subtle = () => globalThis.crypto.subtle;

export const PBKDF2_ROUNDS = 100_000;
const MIN_ROUNDS = 10_000;
const TOTP_STEP_S = 30;

/** ADMIN_SECRET is long enough to be a key; shorter or unset, the panel is off. */
export const adminSecretOk = () => (process.env.ADMIN_SECRET ?? "").length >= 32;

// ---- bytes <-> text --------------------------------------------------------

export function b64u(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function unb64u(text: string): Uint8Array<ArrayBuffer> {
  const s = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

export const randomBytes = (n: number) => globalThis.crypto.getRandomValues(new Uint8Array(n));

/** constant-time compare of two byte strings */
export function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

// ---- tokens ----------------------------------------------------------------

/** a new cookie or link token: 32 random bytes, base64url */
export const newToken = () => b64u(randomBytes(32));

/** SHA-256 of a token, as hex: what the database keeps */
export async function sha256(text: string): Promise<string> {
  return hex(new Uint8Array(await subtle().digest("SHA-256", enc.encode(text))));
}

// ---- passwords -------------------------------------------------------------

async function pbkdf2(password: string, salt: Uint8Array, rounds: number): Promise<Uint8Array> {
  const key = await subtle().importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await subtle().deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: rounds }, key, 256);
  return new Uint8Array(bits);
}

/** "pbkdf2-sha256$<rounds>$<salt>$<hash>" */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await pbkdf2(password, salt, PBKDF2_ROUNDS);
  return `pbkdf2-sha256$${PBKDF2_ROUNDS}$${b64u(salt)}$${b64u(hash)}`;
}

/** true when `password` matches `stored`. A missing or malformed `stored`
 *  still costs one full hash, so the time taken does not tell whether an
 *  account exists. */
export async function checkPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  const parts = (stored ?? "").split("$");
  const storedRounds = Number(parts[1]);
  // rounds outside what a Worker can compute cannot be checked here: refused,
  // not quietly checked with other rounds (which could never match)
  const ok =
    parts.length === 4 &&
    parts[0] === "pbkdf2-sha256" &&
    /^\d+$/.test(parts[1]) &&
    storedRounds >= MIN_ROUNDS &&
    storedRounds <= PBKDF2_ROUNDS;
  const rounds = ok ? storedRounds : PBKDF2_ROUNDS;
  let salt = randomBytes(16);
  let want: Uint8Array<ArrayBuffer> | null = null;
  try {
    if (ok) [salt, want] = [unb64u(parts[2]), unb64u(parts[3])];
  } catch {
    want = null;
  }
  const got = await pbkdf2(password, salt, rounds);
  return want !== null && sameBytes(got, want);
}

/** The password rules, as one sentence to show, or null when it is fine. */
export function passwordProblem(password: string, repeat: string, email: string): string | null {
  if (password.length < 12) return "The password needs at least 12 characters.";
  if (password.length > 200) return "The password can have at most 200 characters.";
  if (password !== repeat) return "The two passwords are not the same.";
  // only a name long enough to mean something: "a@…" must not forbid every "a"
  const name = email.toLowerCase().split("@")[0];
  if (name.length >= 4 && password.toLowerCase().includes(name))
    return "The password must not contain your email name.";
  return null;
}

// ---- base32 (the format authenticator apps read) ---------------------------

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function unbase32(text: string): Uint8Array {
  const clean = text.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new Error("not base32");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

// ---- TOTP ------------------------------------------------------------------

/** a new authenticator key: 20 random bytes, base32 (what the app is given) */
export const newTotpKey = () => base32(randomBytes(20));

/** the code for one 30-second step */
export async function totpAt(key: Uint8Array, step: number, digits = 6): Promise<string> {
  const msg = new Uint8Array(8);
  let n = step;
  for (let i = 7; i >= 0; i--) {
    msg[i] = n & 255;
    n = Math.floor(n / 256);
  }
  const k = await subtle().importKey("raw", key, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const mac = new Uint8Array(await subtle().sign("HMAC", k, msg));
  const off = mac[mac.length - 1] & 15;
  const bin = ((mac[off] & 127) << 24) | (mac[off + 1] << 16) | (mac[off + 2] << 8) | mac[off + 3];
  return String(bin % 10 ** digits).padStart(digits, "0");
}

export const stepNow = (ms = Date.now()) => Math.floor(ms / 1000 / TOTP_STEP_S);

/** The step `code` belongs to (now, or one step either side for a phone
 *  clock a little off), or null. The caller refuses a step it has already
 *  accepted, so one code cannot be used twice. */
export async function checkTotp(base32Key: string, code: string, ms = Date.now()): Promise<number | null> {
  const clean = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(clean)) return null;
  const key = unbase32(base32Key);
  const now = stepNow(ms);
  let found: number | null = null;
  // all three are computed, so the time taken does not say which matched
  for (const step of [now - 1, now, now + 1]) {
    const want = await totpAt(key, step);
    if (sameBytes(enc.encode(want), enc.encode(clean)) && found === null) found = step;
  }
  return found;
}

/** what the QR code holds */
export const otpauthUri = (email: string, base32Key: string) =>
  `otpauth://totp/${encodeURIComponent(`ArpenArt:${email}`)}?secret=${base32Key}&issuer=ArpenArt&algorithm=SHA1&digits=6&period=30`;

// ---- recovery codes --------------------------------------------------------

// no 0/o, 1/l/i: a code copied from paper must read one way
const CODE_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";

/** ten codes like "k7m2p-x9q4r" (about 49 bits each) */
export function newRecoveryCodes(count = 10): string[] {
  return Array.from({ length: count }, () => {
    const bytes = randomBytes(10);
    const s = Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
    return `${s.slice(0, 5)}-${s.slice(5)}`;
  });
}

/** the form a recovery code is hashed in: lower case, no dash or space */
export const normaliseRecovery = (code: string) => code.toLowerCase().replace(/[\s-]/g, "");

export const looksLikeRecovery = (code: string) => /^[a-z2-9]{10}$/.test(normaliseRecovery(code));

// ---- encryption of the authenticator key -----------------------------------

async function aesKey(purpose: string): Promise<CryptoKey> {
  const secret = process.env.ADMIN_SECRET ?? "";
  if (secret.length < 32) throw new Error("ADMIN_SECRET missing or too short");
  const base = await subtle().importKey("raw", enc.encode(secret), "HKDF", false, ["deriveKey"]);
  return subtle().deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: enc.encode("arpenart-admin"), info: enc.encode(purpose) },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** "v1.<iv>.<ciphertext>"; `purpose` binds it to one use, so a value sealed
 *  for one job cannot be passed off as another */
export async function seal(plain: string, purpose = "totp"): Promise<string> {
  const iv = randomBytes(12);
  const ct = await subtle().encrypt({ name: "AES-GCM", iv }, await aesKey(purpose), enc.encode(plain));
  return `v1.${b64u(iv)}.${b64u(new Uint8Array(ct))}`;
}

/** the plain text, or null when it was not sealed with this ADMIN_SECRET */
export async function unseal(sealed: string, purpose = "totp"): Promise<string | null> {
  const [v, iv, ct] = sealed.split(".");
  if (v !== "v1" || !iv || !ct) return null;
  try {
    const plain = await subtle().decrypt({ name: "AES-GCM", iv: unb64u(iv) }, await aesKey(purpose), unb64u(ct));
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}
