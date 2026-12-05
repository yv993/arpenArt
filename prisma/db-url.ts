// WHICH DATABASE A COMMAND MAY TOUCH. Prisma's commands (prisma.config.ts) and
// the import (seed.ts) both get their address here and nowhere else.
//
//  - Every command, including the ones that can erase data (migrate dev,
//    migrate reset, db push), runs only on THE TEST DATABASE: the Docker one
//    in compose.yaml, matched by host, port and name. A host name alone is not
//    enough, because a tunnel or proxy on this computer can lead to the real
//    database.
//  - Any other database on this computer gets only REMOTE_COMMANDS.
//  - A remote one is allowed only when DB_ALLOW_HOST names its direct host
//    exactly, and only for REMOTE_COMMANDS. None of them can erase the tables,
//    but Studio and the import write rows: Studio can change or delete any row.
//  - An address that could lead somewhere other than its own host is refused:
//    the `pg` driver lets ?host= replace the host, and falls back to PGHOST
//    when there is none.
//
// The address holds the password, so no message here may include it. `new URL`
// puts the whole text in its error, which is why that error is never passed on.

import { existsSync } from "node:fs";
import { resolve } from "node:path";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
/** `migrate diff` between files or schemas, without any database */
const OFFLINE_DIFF = "migrate diff (no database)";
/** the Docker test database (compose.yaml): the only one any command may erase */
const TEST_DATABASE = { port: "5440", name: "arpenart_test" };
// `migrate resolve` only marks a row in _prisma_migrations: it is the way out
// after a migration fails part way. `migrate diff` with a datasource only reads.
const REMOTE_COMMANDS = new Set([
  "migrate deploy",
  "migrate status",
  "migrate resolve",
  "migrate diff",
  "studio",
  "db seed",
  "seed",
  "check",
]);
/** Prisma commands that never connect, so they need no address at all */
const OFFLINE_COMMANDS = new Set(["generate", "validate", "format", "version", "help", OFFLINE_DIFF]);
const SAFE_PARAMS = new Set(["sslmode", "channel_binding", "connect_timeout", "application_name"]);

export class UnsafeDatabase extends Error {}

/** The address for this command, or undefined when none is set (or needed). */
export function databaseUrl(command: string): string | undefined {
  if (OFFLINE_COMMANDS.has(command)) return undefined;

  // .env.local only. A variable already set for the command wins.
  const envFile = resolve(process.cwd(), ".env.local");
  if (existsSync(envFile)) process.loadEnvFile(envFile);

  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) return undefined;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UnsafeDatabase("DATABASE_URL is not a valid address.");
  }
  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
    throw new UnsafeDatabase("DATABASE_URL must start with postgresql://");
  }
  const host = url.hostname.toLowerCase();
  if (!LOCAL_HOSTS.has(host) && !/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(host)) {
    throw new UnsafeDatabase("DATABASE_URL needs one plain host name.");
  }
  if (!/^\/[\w-]+$/.test(url.pathname)) {
    throw new UnsafeDatabase("DATABASE_URL needs a plain database name after the host.");
  }
  for (const name of url.searchParams.keys()) {
    if (!SAFE_PARAMS.has(name)) {
      throw new UnsafeDatabase(
        `DATABASE_URL has a setting that is not allowed. Allowed: ${[...SAFE_PARAMS].join(", ")}.`,
      );
    }
  }

  if (LOCAL_HOSTS.has(host)) {
    const testDatabase = url.port === TEST_DATABASE.port && url.pathname === `/${TEST_DATABASE.name}`;
    if (!testDatabase && !REMOTE_COMMANDS.has(command)) {
      throw new UnsafeDatabase(
        `Refusing "${command}" on ${describeDatabase(url.toString())}:${url.port || "5432"}. It can erase data, so it ` +
          `runs only on the Docker test database (${TEST_DATABASE.name} on port ${TEST_DATABASE.port}).`,
      );
    }
    return url.toString();
  }

  // Neon's pooled host shares sessions between clients. Migrations need the
  // direct one, which is the same name without "-pooler".
  const direct = host.endsWith(".neon.tech") ? host.replace(/^([^.]+)-pooler\./, "$1.") : host;
  if (process.env.DB_ALLOW_HOST?.trim().toLowerCase() !== direct) {
    throw new UnsafeDatabase(
      `Refusing the remote database at ${direct}. To allow it, set DB_ALLOW_HOST to exactly that host.`,
    );
  }
  if (!REMOTE_COMMANDS.has(command)) {
    throw new UnsafeDatabase(
      `Refusing "${command}" on the remote database at ${direct}. Allowed there: ${[...REMOTE_COMMANDS].join(", ")}.`,
    );
  }
  url.hostname = direct;

  // Always check the server's certificate. Prisma's migration engine and the
  // JavaScript drivers spell that differently, and each ignores or rejects
  // the other's spelling.
  if (command.startsWith("migrate ")) {
    url.searchParams.set("sslmode", "require");
    url.searchParams.set("sslaccept", "strict");
  } else {
    url.searchParams.set("sslmode", "verify-full");
  }
  return url.toString();
}

/** "arpenart on localhost": safe to print */
export function describeDatabase(address: string): string {
  const url = new URL(address);
  return `${url.pathname.slice(1)} on ${url.hostname}`;
}

/** The Prisma command being run, read from its arguments. Only the first
 *  words count. With a flag in front of a command, the result matches no
 *  allowed command, so only the test database accepts it. */
export function prismaCommand(argv: readonly string[]): string {
  if (argv.some((a) => a === "--url" || a.startsWith("--url="))) {
    throw new UnsafeDatabase("--url skips the database safety check. Set DATABASE_URL instead.");
  }
  const [first = "", second = ""] = argv;
  // `prisma`, `prisma --help` and `prisma --version` only print
  if (argv.length === 0 || argv.every((a) => ["-h", "--help", "-v", "--version"].includes(a))) {
    return argv.some((a) => a === "-v" || a === "--version") ? "version" : "help";
  }
  if (first === "migrate" && second === "diff" && !argv.some((a) => a.includes("config-datasource"))) {
    return OFFLINE_DIFF;
  }
  return first === "migrate" || first === "db" ? `${first} ${second}` : first;
}
