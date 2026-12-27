import type { DbContext } from "./types";

export function getPostgresCompose(ctx: DbContext): string {
  const volumeName = `${ctx.projectName.replace(/[^a-zA-Z0-9_-]/g, "_")}_pgdata`;
  return [
    "services:",
    "  db:",
    "    image: postgres:16-alpine",
    "    restart: unless-stopped",
    "    environment:",
    "      POSTGRES_DB: ivlabs",
    "      POSTGRES_USER: postgres",
    "      POSTGRES_PASSWORD: postgres",
    "    ports:",
    '      - "5432:5432"',
    "    volumes:",
    `      - ${volumeName}:/var/lib/postgresql/data`,
    "",
    "volumes:",
    `  ${volumeName}:`,
    "",
  ].join("\n");
}
