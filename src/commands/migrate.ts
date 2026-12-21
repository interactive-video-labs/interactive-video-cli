import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type WrapperType = "react" | "vue" | "angular" | "svelte";
export type BackendType = "none" | "fastapi" | "flask";

export interface MigrateOptions {
  dryRun?: boolean;
  force?: boolean;
  json?: boolean;
}

export interface MigratedIvLabsConfig {
  $schema: string;
  wrapper: WrapperType;
  backend: BackendType;
  corePackage: string;
  migratedFrom: "ivlabs-create";
  routes?: {
    decisions?: string;
    sessionState?: string;
    validateTransition?: string;
  };
}

export interface MigrationReport {
  directory: string;
  dryRun: boolean;
  detectedSources: string[];
  configWritten: boolean;
  bundleSanitized: boolean;
  warnings: string[];
  config: MigratedIvLabsConfig;
}

const VALID_WRAPPERS: readonly WrapperType[] = ["react", "vue", "angular", "svelte"];
const VALID_BACKENDS: readonly BackendType[] = ["none", "fastapi", "flask"];

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function normalizeWrapper(value: unknown, warnings: string[]): WrapperType {
  if (typeof value === "string") {
    const lower = value.toLowerCase().replace(/^@interactive-video-labs\//, "");
    if ((VALID_WRAPPERS as readonly string[]).includes(lower)) {
      return lower as WrapperType;
    }
    warnings.push(`Unknown wrapper "${value}" in legacy config; defaulting to "react".`);
  }
  return "react";
}

function normalizeBackend(value: unknown, warnings: string[]): BackendType {
  if (typeof value === "string") {
    const lower = value.toLowerCase().replace(/^interactive-video-labs-/, "");
    if ((VALID_BACKENDS as readonly string[]).includes(lower)) {
      return lower as BackendType;
    }
    warnings.push(`Unknown backend "${value}" in legacy config; defaulting to "none".`);
  }
  return "none";
}

function stripEditorMetadata(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }

  const record = raw as Record<string, unknown>;
  const hasBundleShape =
    Array.isArray(record.segments) ||
    Array.isArray(record.cues) ||
    typeof record.entrySegmentId === "string";

  if (!hasBundleShape) {
    return null;
  }

  const {
    nodePositions: _nodePositions,
    selectionState: _selectionState,
    selectedSegmentId: _selectedSegmentId,
    selectedCueId: _selectedCueId,
    playheadTime: _playheadTime,
    ...cleanBundle
  } = record;

  return cleanBundle;
}

export async function runMigrate(targetDir = ".", opts: MigrateOptions = {}): Promise<MigrationReport> {
  const dest = path.resolve(process.cwd(), targetDir);
  const warnings: string[] = [];
  const detectedSources: string[] = [];

  let legacyWrapper: unknown;
  let legacyBackend: unknown;
  let legacyRoutes: MigratedIvLabsConfig["routes"];

  const legacyConfigCandidates = [
    "ivlabs-create.config.json",
    ".ivlabsrc.json",
    "ivlabs.config.json",
  ];

  for (const candidate of legacyConfigCandidates) {
    const fullPath = path.join(dest, candidate);
    if (await fileExists(fullPath)) {
      detectedSources.push(candidate);
      try {
        const parsed = JSON.parse(await readFile(fullPath, "utf8")) as Record<string, unknown>;
        legacyWrapper ??= parsed.wrapper ?? parsed.framework;
        legacyBackend ??= parsed.backend ?? parsed.adapter;
        if (parsed.routes && typeof parsed.routes === "object" && !Array.isArray(parsed.routes)) {
          legacyRoutes = parsed.routes as MigratedIvLabsConfig["routes"];
        }
      } catch (err) {
        warnings.push(`Failed to parse ${candidate}: ${(err as Error).message}`);
      }
    }
  }

  const pkgPath = path.join(dest, "package.json");
  if (await fileExists(pkgPath)) {
    detectedSources.push("package.json");
    try {
      const pkg = JSON.parse(await readFile(pkgPath, "utf8")) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      const deps = { ...pkg.devDependencies, ...pkg.dependencies };

      if (!legacyWrapper) {
        if (deps["@interactive-video-labs/vue"]) legacyWrapper = "vue";
        else if (deps["@interactive-video-labs/angular"]) legacyWrapper = "angular";
        else if (deps["@interactive-video-labs/svelte"]) legacyWrapper = "svelte";
        else if (deps["@interactive-video-labs/react"]) legacyWrapper = "react";
      }
    } catch (err) {
      warnings.push(`Failed to inspect package.json: ${(err as Error).message}`);
    }
  }

  const config: MigratedIvLabsConfig = {
    $schema: "./ivlabs.schema.json",
    wrapper: normalizeWrapper(legacyWrapper, warnings),
    backend: normalizeBackend(legacyBackend, warnings),
    corePackage: "@interactive-video-labs/core",
    migratedFrom: "ivlabs-create",
    ...(legacyRoutes ? { routes: legacyRoutes } : {}),
  };

  const nextConfigPath = path.join(dest, "ivlabs.config.json");
  const configAlreadyExists = await fileExists(nextConfigPath);
  let configWritten = false;

  if (!opts.dryRun) {
    if (configAlreadyExists && !opts.force) {
      warnings.push("ivlabs.config.json already exists; pass --force to overwrite.");
    } else {
      await mkdir(dest, { recursive: true });
      await writeFile(nextConfigPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");
      configWritten = true;
    }
  }

  let bundleSanitized = false;
  const bundleCandidates = ["ivlabs-project.json", "lesson.bundle.json"];
  for (const bundleName of bundleCandidates) {
    const bundlePath = path.join(dest, bundleName);
    if (!(await fileExists(bundlePath))) continue;

    detectedSources.push(bundleName);
    try {
      const parsed = JSON.parse(await readFile(bundlePath, "utf8"));
      const cleaned = stripEditorMetadata(parsed);
      if (cleaned) {
        if (!opts.dryRun) {
          const outPath = path.join(dest, "ivlabs-bundle.clean.json");
          await writeFile(outPath, `${JSON.stringify(cleaned, null, 2)}\n`, "utf8");
        }
        bundleSanitized = true;
      }
    } catch (err) {
      warnings.push(`Failed to sanitize ${bundleName}: ${(err as Error).message}`);
    }
  }

  const report: MigrationReport = {
    directory: dest,
    dryRun: Boolean(opts.dryRun),
    detectedSources,
    configWritten,
    bundleSanitized,
    warnings,
    config,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    const modeLabel = opts.dryRun ? "[dry-run] " : "";
    console.log(`${modeLabel}Migrated ${dest} -> ${config.wrapper} / ${config.backend}`);
    if (detectedSources.length > 0) {
      console.log(`Detected: ${detectedSources.join(", ")}`);
    }
    if (bundleSanitized) {
      console.log("Sanitized project bundle -> ivlabs-bundle.clean.json");
    }
    for (const w of warnings) {
      console.warn(`Warning: ${w}`);
    }
  }

  return report;
}