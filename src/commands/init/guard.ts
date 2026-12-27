import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

export interface GuardTargetDirOptions {
  force?: boolean;
}

const INVALID_NAME_CHARS = /[<>:"/\\|?*\u0000-\u001f]/;
const RESERVED_BASENAMES = new Set([
  ".",
  "..",
  "con",
  "prn",
  "aux",
  "nul",
  "com1",
  "com2",
  "com3",
  "com4",
  "com5",
  "com6",
  "com7",
  "com8",
  "com9",
  "lpt1",
  "lpt2",
  "lpt3",
  "lpt4",
  "lpt5",
  "lpt6",
  "lpt7",
  "lpt8",
  "lpt9",
]);

/**
 * Validates and normalizes a project name for scaffolding.
 */
export function validateProjectName(rawName: string | undefined): string {
  const trimmed = (rawName ?? "").trim();
  if (!trimmed) {
    throw new Error("Project name is required and cannot be empty.");
  }

  if (INVALID_NAME_CHARS.test(trimmed)) {
    throw new Error(
      `Project name "${trimmed}" contains invalid path characters.`
    );
  }

  const lower = trimmed.toLowerCase();
  if (RESERVED_BASENAMES.has(lower)) {
    throw new Error(`Project name "${trimmed}" is a reserved name.`);
  }

  return trimmed;
}

/**
 * Resolves `targetDir` and ensures it does not contain conflicting files unless `force` is set.
 */
export function assertTargetDirReady(
  targetDir: string,
  options: GuardTargetDirOptions = {}
): string {
  if (!targetDir || !targetDir.trim()) {
    throw new Error("Target directory is required.");
  }

  const resolved = path.resolve(process.cwd(), targetDir);

  if (!existsSync(resolved)) {
    return resolved;
  }

  const entries = readdirSync(resolved);
  const nonIgnoredEntries = entries.filter(
    (entry) => entry !== ".git" && entry !== ".DS_Store"
  );

  if (nonIgnoredEntries.length > 0 && !options.force) {
    throw new Error(
      `Target directory "${resolved}" is not empty (${nonIgnoredEntries.length} item(s) found). Pass --force to overwrite.`
    );
  }

  return resolved;
}