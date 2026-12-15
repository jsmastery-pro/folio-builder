import { existsSync } from "node:fs";

import { defineConfig, env } from "prisma/config";

// The Prisma CLI reads no env files by itself. Load them like Next.js does:
// `.env.local` first, so its values win over `.env`.
for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: env("DATABASE_URL") },
});
