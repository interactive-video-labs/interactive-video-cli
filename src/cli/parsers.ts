import { InvalidArgumentError } from "commander";
import {
  VALID_BACKENDS,
  VALID_PACKAGE_MANAGERS,
  VALID_WRAPPERS,
  type BackendKind,
  type LangKind,
  type PackageManager,
  type WrapperKind,
} from "../config/index";

const PACKAGE_MANAGER_SET = new Set<PackageManager>(VALID_PACKAGE_MANAGERS);

export function parseLanguage(value: string): LangKind {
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
  if (!PACKAGE_MANAGER_SET.has(normalized as PackageManager)) {
    throw new InvalidArgumentError(
      `Unsupported package manager "${value}". Expected one of: ${VALID_PACKAGE_MANAGERS.join(", ")}.`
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