// ============================================================================
// THE ADMIN PANEL'S CRYPTOGRAPHY, with WebCrypto only, so the same code runs
// in Node (dev, tests, scripts) and in a Cloudflare Worker.
//
//  · PASSWORDS: PBKDF2-SHA256, 100,000 rounds, a 16-byte random salt. 100,000
//    is the most a Worker allows (it refuses more), so it is the ceiling here.
//    The stored text names the algorithm and the rounds: a hash is checked
//    with the rounds it was made with, and a stronger scheme needs a new
//    algorithm name next to this one.
//  · THE SIGN-IN CODE is six digits sent by email, kept only as an HMAC
//    keyed with ADMIN_SECRET (loginCodeHash).
//  · TOKENS (cookies, setup links) are 32 random bytes; only their SHA-256 is
//    stored.
// ============================================================================

const enc = new TextEncoder();
const subtle = () => globalThis.crypto.subtle;

export const PBKDF2_ROUNDS = 100_000;
const MIN_ROUNDS = 10_000;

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

// ---- the emailed sign-in code ----------------------------------------------

export const LOGIN_CODE_MIN = 10;

/** six random digits, every value equally likely */
export function newLoginCode(): string {
  const buf = new Uint32Array(1);
  // 4,294,000,000 is a whole multiple of 1,000,000: no digit is favoured
  do globalThis.crypto.getRandomValues(buf);
  while (buf[0] >= 4_294_000_000);
  return String(buf[0] % 1_000_000).padStart(6, "0");
}

/** A code's stored form: HMAC-SHA256 keyed with ADMIN_SECRET, for this one
 *  account. A plain hash of six digits is undone by trying all million, so a
 *  copy of the database alone must not be enough. */
export async function loginCodeHash(adminId: number, code: string): Promise<string> {
  const secret = process.env.ADMIN_SECRET ?? "";
  if (secret.length < 32) throw new Error("ADMIN_SECRET missing or too short");
  const key = await subtle().importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(new Uint8Array(await subtle().sign("HMAC", key, enc.encode(`login-code:${adminId}:${code}`))));
}

/** constant-time compare of two hex texts */
export const sameHex = (a: string, b: string) => sameBytes(enc.encode(a), enc.encode(b));

/** what a typed code looks like after spaces are taken out, or "" */
export const cleanLoginCode = (v: unknown) => {
  const s = typeof v === "string" ? v.replace(/\s/g, "") : "";
  return /^\d{6}$/.test(s) ? s : "";
};
