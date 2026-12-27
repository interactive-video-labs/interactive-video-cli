import { InvalidArgumentError } from "commander";
import type { BackendKind, WrapperKind } from "../config/ivlabsConfig";
import type { TemplateLang } from "../templates/index";
import type { PackageManager } from "../utils/packageManager";

const VALID_WRAPPERS: readonly WrapperKind[] = ["react", "vue", "angular", "svelte"];
const VALID_BACKENDS: readonly BackendKind[] = ["none", "fastapi", "flask"];
const VALID_PACKAGE_MANAGERS = new Set<PackageManager>(["npm", "pnpm", "yarn"]);

export function parseLanguage(value: string): TemplateLang {
  const normalized = value.trim().toLowerCase();
  if (normalized === "ts" || normalized === "typescript") {
    return "ts";
  }
  if (normalized === "js" || normalized === "javascript") {
    return "js";
  }
  throw new InvalidArgumentError(
    `Unsupported language "${value}". Expected one of: ts, js.`
  );
}

export function parseWrapper(value: string): WrapperKind {
  const normalized = value.toLowerCase().replace(/^@interactive-video-labs\//, "");
  if ((VALID_WRAPPERS as readonly string[]).includes(normalized)) {
    return normalized as WrapperKind;
  }
  throw new InvalidArgumentError(`Expected wrapper one of: ${VALID_WRAPPERS.join(", ")}`);
}

export function parseBackend(value: string): BackendKind {
  const normalized = value.toLowerCase().replace(/^interactive-video-labs-/, "");
  if ((VALID_BACKENDS as readonly string[]).includes(normalized)) {
    return normalized as BackendKind;
  }
  throw new InvalidArgumentError(`Expected backend one of: ${VALID_BACKENDS.join(", ")}`);
}

export function parsePackageManager(value: string): PackageManager {
  const normalized = value.trim().toLowerCase();
  if (!VALID_PACKAGE_MANAGERS.has(normalized as PackageManager)) {
    throw new InvalidArgumentError(
      `Unsupported package manager "${value}". Expected one of: npm, pnpm, yarn.`
    );
  }
  return normalized as PackageManager;
}

export function parsePositiveNumber(value: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new InvalidArgumentError(`Expected a positive number, got "${value}"`);
  }
  return parsed;
}