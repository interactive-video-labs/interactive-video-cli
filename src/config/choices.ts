import type { WrapperKind } from "./ivlabsConfig";

export type DbKind = "none" | "sqlite" | "postgres";

export const DEFAULT_DB_URLS: Record<Exclude<DbKind, "none">, string> = {
  sqlite: "sqlite:///./ivlabs.db",
  postgres: "postgresql+psycopg://postgres:postgres@localhost:5432/ivlabs",
};

export const WRAPPER_PACKAGES: Record<WrapperKind, string> = {
  vanilla: "@interactive-video-labs/core",
  react: "@interactive-video-labs/react",
  vue: "@interactive-video-labs/vue",
  angular: "@interactive-video-labs/angular",
  svelte: "@interactive-video-labs/svelte",
};
