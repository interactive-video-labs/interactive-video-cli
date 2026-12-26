import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  detectLegacyState,
  normalizeBackend,
  normalizeWrapper,
} from "./detect.js";
import { sanitizeProjectBundles } from "./sanitize.js";
import type {
  MigratedIvLabsConfig,
  MigrateOptions,
  MigrationReport,
} from "./types.js";
import { fileExists } from "../../utils/fs.js";

export async function runMigrate(
  targetDir = ".",
  opts: MigrateOptions = {}
): Promise<MigrationReport> {
  const dest = path.resolve(process.cwd(), targetDir);
  const warnings: string[] = [];

  const {
    detectedSources,
    legacyWrapper,
    legacyBackend,
    legacyRoutes,
  } = await detectLegacyState(dest, warnings);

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

  const bundleSanitized = await sanitizeProjectBundles(
    dest,
    detectedSources,
    warnings,
    Boolean(opts.dryRun)
  );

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