import { DEFAULT_DB_URLS, type DbKind } from "../config/choices";
import type { FileMap, TemplateScaffoldContext } from "./index";

export { DEFAULT_DB_URLS, type DbKind };

function buildDatabaseModule(ctx: TemplateScaffoldContext, db: Exclude<DbKind, "none">): string {
  const defaultUrl = DEFAULT_DB_URLS[db];

  return [
    "from collections.abc import Generator",
    "import os",
    "from sqlalchemy import create_engine",
    "from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker",
    "",
    `DATABASE_URL = os.getenv("DATABASE_URL", "${ctx.databaseUrl || defaultUrl}")`,
    "",
    'connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}',
    "engine = create_engine(DATABASE_URL, connect_args=connect_args, future=True)",
    'SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, class_=Session)',
    "",
    "class Base(DeclarativeBase):",
    "    pass",
    "",
    "def init_db() -> None:",
    "    Base.metadata.create_all(bind=engine)",
    "",
    "def close_db() -> None:",
    "    engine.dispose()",
    "",
    "def get_db() -> Generator[Session, None, None]:",
    "    db = SessionLocal()",
    "    try:",
    "        yield db",
    "    finally:",
    "        db.close()",
    "",
  ].join("\n");
}

function buildDbReadme(ctx: TemplateScaffoldContext, db: Exclude<DbKind, "none">): string {
  const url = ctx.databaseUrl || DEFAULT_DB_URLS[db];
  const lines = [
    `# Database Setup (${db})`,
    "",
    `- Backend: \`${ctx.backend}\``,
    `- Default \`DATABASE_URL\`: \`${url}\``,
    "",
  ];

  if (db === "postgres") {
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

function buildPostgresCompose(ctx: TemplateScaffoldContext): string {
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
    `      - ${ctx.projectName.replace(/[^a-zA-Z0-9_-]/g, "_")}_pgdata:/var/lib/postgresql/data`,
    "",
    "volumes:",
    `  ${ctx.projectName.replace(/[^a-zA-Z0-9_-]/g, "_")}_pgdata:`,
    "",
  ].join("\n");
}

export function getDbFiles(ctx: TemplateScaffoldContext): FileMap {
  if (ctx.backend === "none") {
    return {};
  }

  const db: DbKind = ctx.db ?? "sqlite";
  if (db === "none") {
    return {};
  }

  const files: FileMap = {
    "app/db.py": buildDatabaseModule(ctx, db),
    "db/README.md": buildDbReadme(ctx, db),
  };

  if (db === "postgres") {
    files["db/docker-compose.yml"] = buildPostgresCompose(ctx);
  }

  return files;
}