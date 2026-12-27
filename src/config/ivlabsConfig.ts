import { access, readFile } from "node:fs/promises";
import path from "node:path";
import type { BackendAdapterKind, BackendSyncProfile, SyncRouteConfig } from "../commands/sync/index";

export type WrapperKind = "vanilla" | "react" | "vue" | "angular" | "svelte";
export type BackendKind = "none" | "fastapi" | "flask";

export interface NamedBackendProfile {
  baseUrl: string;
  adapter: BackendAdapterKind;
  authToken?: string;
  timeoutMs?: number;
  routes?: Partial<SyncRouteConfig>;
}

export interface IvLabsCliConfig {
  $schema?: string;
  wrapper: WrapperKind;
  backend: BackendKind;
  corePackage: string;
  migratedFrom?: "ivlabs-create";
  defaultProfile?: string;
  profiles?: Record<string, NamedBackendProfile>;
  routes?: Partial<SyncRouteConfig>;
  assets?: {
    configUrl?: string;
    cdnBaseUrl?: string;
  };
}

export interface LoadConfigOptions {
  cwd?: string;
  configPath?: string;
  profileName?: string;
}

export interface LoadedIvLabsConfig {
  configPath: string | null;
  exists: boolean;
  config: IvLabsCliConfig;
  warnings: string[];
}

const VALID_WRAPPERS: readonly WrapperKind[] = ["react", "vue", "angular", "svelte"];
const VALID_BACKENDS: readonly BackendKind[] = ["none", "fastapi", "flask"];
const VALID_ADAPTERS: readonly BackendAdapterKind[] = ["fastapi", "flask", "custom"];

export const DEFAULT_IVLABS_CONFIG: IvLabsCliConfig = {
  $schema: "./ivlabs.schema.json",
  wrapper: "react",
  backend: "none",
  corePackage: "@interactive-video-labs/core",
  defaultProfile: "local",
  profiles: {
    local: {
      baseUrl: "http://localhost:8000",
      adapter: "fastapi",
      timeoutMs: 10_000,
    },
  },
};

async function fileExists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function normalizeWrapper(value: unknown, warnings: string[]): WrapperKind {
  if (typeof value === "string") {
    const cleaned = value.toLowerCase().replace(/^@interactive-video-labs\//, "");
    if ((VALID_WRAPPERS as readonly string[]).includes(cleaned)) {
      return cleaned as WrapperKind;
    }
    warnings.push(`Unknown wrapper "${value}" in config; falling back to "react".`);
  }
  return "react";
}

function normalizeBackend(value: unknown, warnings: string[]): BackendKind {
  if (typeof value === "string") {
    const cleaned = value.toLowerCase().replace(/^interactive-video-labs-/, "");
    if ((VALID_BACKENDS as readonly string[]).includes(cleaned)) {
      return cleaned as BackendKind;
    }
    warnings.push(`Unknown backend "${value}" in config; falling back to "none".`);
  }
  return "none";
}

function normalizeAdapter(value: unknown): BackendAdapterKind {
  if (typeof value === "string" && (VALID_ADAPTERS as readonly string[]).includes(value)) {
    return value as BackendAdapterKind;
  }
  return "fastapi";
}

export async function resolveConfigPath(
  cwd: string = process.cwd(),
  explicitPath?: string
): Promise<string | null> {
  if (explicitPath) {
    return path.resolve(cwd, explicitPath);
  }

  const candidates = [
    "ivlabs.config.json",
    "ivlabs-create.config.json",
    ".ivlabsrc.json",
  ];

  for (const candidate of candidates) {
    const fullPath = path.join(cwd, candidate);
    if (await fileExists(fullPath)) {
      return fullPath;
    }
  }

  return null;
}

export async function loadIvLabsConfig(
  opts: LoadConfigOptions = {}
): Promise<LoadedIvLabsConfig> {
  const cwd = path.resolve(opts.cwd ?? process.cwd());
  const warnings: string[] = [];
  const resolvedPath = await resolveConfigPath(cwd, opts.configPath);

  if (!resolvedPath || !(await fileExists(resolvedPath))) {
    return {
      configPath: resolvedPath,
      exists: false,
      config: structuredClone(DEFAULT_IVLABS_CONFIG),
      warnings,
    };
  }

  let rawRecord: Record<string, unknown> = {};
  try {
    const text = await readFile(resolvedPath, "utf8");
    const parsed = JSON.parse(text) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Config root must be a JSON object.");
    }
    rawRecord = parsed as Record<string, unknown>;
  } catch (err) {
    warnings.push(`Failed to parse ${resolvedPath}: ${(err as Error).message}`);
    return {
      configPath: resolvedPath,
      exists: false,
      config: structuredClone(DEFAULT_IVLABS_CONFIG),
      warnings,
    };
  }

  const profiles: Record<string, NamedBackendProfile> = {
    ...structuredClone(DEFAULT_IVLABS_CONFIG.profiles!),
  };

  if (rawRecord.profiles && typeof rawRecord.profiles === "object" && !Array.isArray(rawRecord.profiles)) {
    for (const [name, value] of Object.entries(rawRecord.profiles as Record<string, unknown>)) {
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      const p = value as Record<string, unknown>;
      if (typeof p.baseUrl !== "string" || !p.baseUrl.trim()) {
        warnings.push(`Profile "${name}" is missing baseUrl; skipped.`);
        continue;
      }
      profiles[name] = {
        baseUrl: p.baseUrl.trim(),
        adapter: normalizeAdapter(p.adapter),
        ...(typeof p.authToken === "string" ? { authToken: p.authToken } : {}),
        ...(typeof p.timeoutMs === "number" ? { timeoutMs: p.timeoutMs } : {}),
        ...(p.routes && typeof p.routes === "object" && !Array.isArray(p.routes)
          ? { routes: p.routes as Partial<SyncRouteConfig> }
          : {}),
      };
    }
  }

  const routes =
    rawRecord.routes && typeof rawRecord.routes === "object" && !Array.isArray(rawRecord.routes)
      ? (rawRecord.routes as Partial<SyncRouteConfig>)
      : undefined;

  const assets =
    rawRecord.assets && typeof rawRecord.assets === "object" && !Array.isArray(rawRecord.assets)
      ? (rawRecord.assets as IvLabsCliConfig["assets"])
      : undefined;

  const config: IvLabsCliConfig = {
    $schema:
      typeof rawRecord.$schema === "string"
        ? rawRecord.$schema
        : DEFAULT_IVLABS_CONFIG.$schema,
    wrapper: normalizeWrapper(rawRecord.wrapper ?? rawRecord.framework, warnings),
    backend: normalizeBackend(rawRecord.backend ?? rawRecord.adapter, warnings),
    corePackage:
      typeof rawRecord.corePackage === "string" && rawRecord.corePackage.trim()
        ? rawRecord.corePackage.trim()
        : DEFAULT_IVLABS_CONFIG.corePackage,
    ...(rawRecord.migratedFrom === "ivlabs-create" ? { migratedFrom: "ivlabs-create" } : {}),
    defaultProfile:
      typeof rawRecord.defaultProfile === "string" && rawRecord.defaultProfile.trim()
        ? rawRecord.defaultProfile.trim()
        : DEFAULT_IVLABS_CONFIG.defaultProfile,
    profiles,
    ...(routes ? { routes } : {}),
    ...(assets ? { assets } : {}),
  };

  return {
    configPath: resolvedPath,
    exists: true,
    config,
    warnings,
  };
}

export function resolveBackendSyncProfile(
  loaded: LoadedIvLabsConfig,
  requestedProfile?: string,
  env: NodeJS.ProcessEnv = process.env
): BackendSyncProfile {
  const profileName = requestedProfile ?? loaded.config.defaultProfile ?? "local";
  const fromConfig = loaded.config.profiles?.[profileName];

  const baseUrl = env.IVLABS_BACKEND_URL ?? fromConfig?.baseUrl ?? "http://localhost:8000";
  const adapter =
    (env.IVLABS_BACKEND_ADAPTER as BackendAdapterKind | undefined) ??
    fromConfig?.adapter ??
    (loaded.config.backend === "flask" ? "flask" : "fastapi");
  const authToken = env.IVLABS_BACKEND_TOKEN ?? fromConfig?.authToken;

  const mergedRoutes: Partial<SyncRouteConfig> = {
    ...(loaded.config.routes ?? {}),
    ...(fromConfig?.routes ?? {}),
  };

  return {
    name: profileName,
    baseUrl,
    adapter: normalizeAdapter(adapter),
    ...(authToken ? { authToken } : {}),
    ...(typeof fromConfig?.timeoutMs === "number" ? { timeoutMs: fromConfig.timeoutMs } : {}),
    ...(Object.keys(mergedRoutes).length > 0 ? { routes: mergedRoutes } : {}),
  };
}