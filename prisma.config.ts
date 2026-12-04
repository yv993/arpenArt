import { defineConfig } from "prisma/config";
import { databaseUrl, prismaCommand } from "./prisma/db-url";

// Prisma's commands read their database address here, after the safety check
// in prisma/db-url.ts. Without DATABASE_URL, `prisma generate` still works.
const url = databaseUrl(prismaCommand(process.argv.slice(2)));

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  ...(url ? { datasource: { url } } : {}),
});
