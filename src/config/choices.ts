export type DbKind = "none" | "sqlite" | "postgres";

export const DEFAULT_DB_URLS: Record<Exclude<DbKind, "none">, string> = {
  sqlite: "sqlite:///./ivlabs.db",
  postgres: "postgresql+psycopg://postgres:postgres@localhost:5432/ivlabs",
};
