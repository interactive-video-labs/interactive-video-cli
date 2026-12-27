import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { DEFAULT_BACKEND_ROUTES } from "../../adapters/backendHttp/types";
import {
  DEFAULT_CHECK_TIMEOUT_MS,
  DEFAULT_CORE_PACKAGE,
  NODE_MIN_MAJOR,
  WRAPPER_PACKAGES,
} from "../../config/index";
import { fileExists, parseMajorVersion, readJsonSafe } from "../../utils/fs";
import type { DoctorCheckResult } from "./types";

const execFileAsync = promisify(execFile);

export async function checkNodeRuntime(): Promise<DoctorCheckResult> {
  const major = parseMajorVersion(process.version);
  if (major !== null && major >= NODE_MIN_MAJOR) {
    return {
      id: "node-runtime",
      label: "Node.js runtime",
      status: "pass",
      message: `Node ${process.version} meets >=${NODE_MIN_MAJOR} requirement.`,
    };
  }
  return {
    id: "node-runtime",
    label: "Node.js runtime",
    status: "fail",
    message: `Node ${process.version} is below the recommended >=${NODE_MIN_MAJOR} baseline.`,
  };
}

export async function checkPnpm(): Promise<DoctorCheckResult> {
  try {
    const { stdout } = await execFileAsync("pnpm", ["--version"], {
      timeout: DEFAULT_CHECK_TIMEOUT_MS,
    });
    return {
      id: "pnpm-cli",
      label: "pnpm availability",
      status: "pass",
      message: `pnpm ${stdout.trim()} available.`,
    };
  } catch (err) {
    return {
      id: "pnpm-cli",
      label: "pnpm availability",
      status: "warn",
      message: `pnpm not detected on PATH (${(err as Error).message}).`,
    };
  }
}

export async function checkConfigAndPackages(
  dest: string,
  configPath?: string
): Promise<DoctorCheckResult[]> {
  const results: DoctorCheckResult[] = [];

  const resolvedConfig = path.resolve(dest, configPath ?? "ivlabs.config.json");
  const config = await readJsonSafe(resolvedConfig);

  if (!config) {
    results.push({
      id: "ivlabs-config",
      label: "CLI config",
      status: "warn",
      message: `No valid ivlabs.config.json found at ${resolvedConfig}. Run "ivlabs init" or "ivlabs migrate".`,
    });
  } else {
    results.push({
      id: "ivlabs-config",
      label: "CLI config",
      status: "pass",
      message: `Loaded ${path.basename(resolvedConfig)} (wrapper=${String(config.wrapper ?? "unset")}, backend=${String(config.backend ?? "unset")}).`,
      detail: {
        migratedFrom: config.migratedFrom,
        corePackage: config.corePackage,
      },
    });
  }

  const pkgPath = path.join(dest, "package.json");
  const pkg = await readJsonSafe(pkgPath);
  if (!pkg) {
    results.push({
      id: "package-json",
      label: "package.json",
      status: "warn",
      message: "No package.json found in workspace.",
    });
    return results;
  }

  const deps = {
    ...((pkg.devDependencies as Record<string, string> | undefined) ?? {}),
    ...((pkg.dependencies as Record<string, string> | undefined) ?? {}),
  };

  const wrapperPackages = Object.values(WRAPPER_PACKAGES).filter(
    (name) => name !== DEFAULT_CORE_PACKAGE
  );
  const presentWrappers = wrapperPackages.filter((name) => name in deps);
  const hasCore = DEFAULT_CORE_PACKAGE in deps;

  if (presentWrappers.length > 0 && !hasCore) {
    results.push({
      id: "core-wrapper-parity",
      label: "Core & wrapper parity",
      status: "fail",
      message: `Wrapper package(s) [${presentWrappers.join(", ")}] present without ${DEFAULT_CORE_PACKAGE}.`,
    });
  } else if (hasCore) {
    results.push({
      id: "core-wrapper-parity",
      label: "Core & wrapper parity",
      status: "pass",
      message: `Found ${DEFAULT_CORE_PACKAGE} (${deps[DEFAULT_CORE_PACKAGE]})${
        presentWrappers.length ? ` with ${presentWrappers.join(", ")}` : ""
      }.`,
    });
  } else {
    results.push({
      id: "core-wrapper-parity",
      label: "Core & wrapper parity",
      status: "warn",
      message: "No @interactive-video-labs/* dependencies declared in package.json.",
    });
  }

  if (await fileExists(path.join(dest, "ivlabs-create.config.json"))) {
    results.push({
      id: "legacy-create-config",
      label: "Legacy ivlabs-create config",
      status: "warn",
      message: "Detected legacy ivlabs-create.config.json; run `ivlabs migrate` to upgrade.",
    });
  }

  if (!(await fileExists(path.join(dest, "node_modules")))) {
    results.push({
      id: "node-modules",
      label: "Installed dependencies",
      status: "warn",
      message: "node_modules is missing; run `pnpm install`.",
    });
  }

  return results;
}

export async function checkBackendHealth(backendUrl: string): Promise<DoctorCheckResult> {
  const healthUrl = `${backendUrl.replace(/\/+$/, "")}/health`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_CHECK_TIMEOUT_MS);

  try {
    const res = await fetch(healthUrl, { signal: controller.signal });
    if (res.ok) {
      return {
        id: "backend-health",
        label: "Backend health",
        status: "pass",
        message: `Backend healthy at ${healthUrl} (${res.status}).`,
      };
    }
    return {
      id: "backend-health",
      label: "Backend health",
      status: "warn",
      message: `Backend responded with ${res.status} at ${healthUrl}.`,
    };
  } catch (err) {
    return {
      id: "backend-health",
      label: "Backend health",
      status: "warn",
      message: `Backend unreachable at ${healthUrl}: ${(err as Error).message}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function checkOpenApiDrift(dest: string, openApiPath: string): Promise<DoctorCheckResult> {
  const resolved = path.resolve(dest, openApiPath);
  const spec = await readJsonSafe(resolved);
  if (!spec) {
    return {
      id: "openapi-spec",
      label: "OpenAPI contract",
      status: "warn",
      message: `Could not parse OpenAPI JSON at ${resolved}.`,
    };
  }

  const pathsObj =
    spec.paths && typeof spec.paths === "object" && !Array.isArray(spec.paths)
      ? (spec.paths as Record<string, unknown>)
      : {};
  const pathCount = Object.keys(pathsObj).length;
  const expectedRoutes = [
    DEFAULT_BACKEND_ROUTES.validateTransition,
    DEFAULT_BACKEND_ROUTES.recordDecision,
  ];
  const missing = expectedRoutes.filter((route) => !(route in pathsObj));

  if (missing.length > 0) {
    return {
      id: "openapi-spec",
      label: "OpenAPI contract",
      status: "warn",
      message: `OpenAPI spec has ${pathCount} path(s); missing expected routes: ${missing.join(", ")}.`,
    };
  }

  return {
    id: "openapi-spec",
    label: "OpenAPI contract",
    status: "pass",
    message: `OpenAPI spec verified (${pathCount} path(s), expected sync routes present).`,
  };
}