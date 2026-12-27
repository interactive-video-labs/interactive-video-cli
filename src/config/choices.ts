import type { BackendKind, DbKind, LangKind, PackageManager, WrapperKind } from "./types";

export type { DbKind };

export const VALID_WRAPPERS: readonly WrapperKind[] = [
  "react",
  "vue",
  "angular",
  "svelte",
  "vanilla",
];

export const VALID_BACKENDS: readonly BackendKind[] = ["none", "fastapi", "flask"];

export const VALID_PACKAGE_MANAGERS: readonly PackageManager[] = [
  "pnpm",
  "npm",
  "yarn",
];

export const VALID_LANGUAGES: readonly LangKind[] = ["ts", "js"];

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

export function normalizeWrapper(
  value: unknown,
  warnings?: string[],
  contextLabel = "config"
): WrapperKind {
  if (typeof value === "string") {
    const cleaned = value.trim().toLowerCase().replace(/^@interactive-video-labs\//, "");
    if ((VALID_WRAPPERS as readonly string[]).includes(cleaned)) {
      return cleaned as WrapperKind;
    }
    warnings?.push(
      `Unknown wrapper "${value}" in ${contextLabel}; falling back to "react".`
    );
  }
  return "react";
}

export function normalizeBackend(
  value: unknown,
  warnings?: string[],
  contextLabel = "config"
): BackendKind {
  if (typeof value === "string") {
    const cleaned = value.trim().toLowerCase().replace(/^interactive-video-labs-/, "");
    if ((VALID_BACKENDS as readonly string[]).includes(cleaned)) {
      return cleaned as BackendKind;
    }
    warnings?.push(
      `Unknown backend "${value}" in ${contextLabel}; falling back to "none".`
    );
  }
  return "none";
}

export function normalizePackageManager(value: unknown): PackageManager {
  if (typeof value === "string") {
    const cleaned = value.trim().toLowerCase();
    if ((VALID_PACKAGE_MANAGERS as readonly string[]).includes(cleaned)) {
      return cleaned as PackageManager;
    }
  }
  return "pnpm";
}
