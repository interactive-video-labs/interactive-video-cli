import type { DbContext } from "./types";

export function getDbReadme(ctx: DbContext): string {
  const lines = [
    `# Database Setup (${ctx.db})`,
    "",
    `- Backend: \`${ctx.backend}\``,
    `- Default \`DATABASE_URL\`: \`${ctx.databaseUrl}\``,
    "",
  ];

  if (ctx.db === "postgres") {
    lines.push(
      "## Local Postgres",
      "",
      "```bash",
      "docker compose -f db/docker-compose.yml up -d",
      "```",
      "",
      "Install the Postgres driver alongside SQLAlchemy (e.g. `psycopg[binary]` or `psycopg2-binary`).",
      ""
    );
  }

  lines.push(
    "## Migrations",
    "",
    "Startup table creation (`init_db`) is for local development only; use Alembic or your migration tool for production deployments.",
    ""
  );

  return lines.join("\n");
}
