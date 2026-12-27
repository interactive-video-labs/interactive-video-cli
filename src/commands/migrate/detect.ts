import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  CONFIG_CANDIDATES,
  normalizeBackend as normalizeBackendShared,
  normalizeWrapper as normalizeWrapperShared,
} from "../../config/index";
import { fileExists } from "../../utils/fs";
import type { BackendType, MigratedIvLabsConfig, WrapperType } from "./types";

export interface DetectedLegacyState {
  detectedSources: string[];
  legacyWrapper?: unknown;
  legacyBackend?: unknown;
  legacyRoutes?: MigratedIvLabsConfig["routes"];
}

export function normalizeWrapper(value: unknown, warnings: string[]): WrapperType {
  return normalizeWrapperShared(value, warnings, "legacy config");
}

export function normalizeBackend(value: unknown, warnings: string[]): BackendType {
  return normalizeBackendShared(value, warnings, "legacy config");
}

export async function detectLegacyState(
  dest: string,
  warnings: string[]
): Promise<DetectedLegacyState> {
  const detectedSources: string[] = [];
  let legacyWrapper: unknown;
  let legacyBackend: unknown;
  let legacyRoutes: MigratedIvLabsConfig["routes"];

  for (const candidate of CONFIG_CANDIDATES) {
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

  return {
    detectedSources,
    legacyWrapper,
    legacyBackend,
    legacyRoutes,
  };
}