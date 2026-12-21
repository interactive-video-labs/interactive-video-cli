import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type DoctorStatus = "pass" | "warn" | "fail";

export interface DoctorCheckResult {
  id: string;
  label: string;
  status: DoctorStatus;
  message: string;
  detail?: Record<string, unknown>;
}

export interface DoctorOptions {
  configPath?: string;
  backendUrl?: string;
  openApiPath?: string;
  strict?: boolean;
  json?: boolean;
}

export interface DoctorReport {
  directory: string;
  passed: number;
  warnings: number;
  failures: number;
  healthy: boolean;
  checks: DoctorCheckResult[];
}

async function fileExists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function readJsonSafe(targetPath: string): Promise<Record<string, unknown> | null> {
  try {
    const raw = await readFile(targetPath, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function parseMajorVersion(versionText: string): number | null {
  const match = versionText.trim().match(/^v?(\d+)/);
  return match ? Number(match[1]) : null;
}

async function checkNodeRuntime(): Promise<DoctorCheckResult> {
  const major = parseMajorVersion(process.version);
  if (major !== null && major >= 20) {
    return {
      id: "node-runtime",
      label: "Node.js runtime",
      status: "pass",
      message: `Node ${process.version} meets >=20 requirement.`,
    };
  }
  return {
    id: "node-runtime",
    label: "Node.js runtime",
    status: "fail",
    message: `Node ${process.version} is below the recommended >=20 baseline.`,
  };
}

async function checkPnpm(): Promise<DoctorCheckResult> {
  try {
    const { stdout } = await execFileAsync("pnpm", ["--version"], { timeout: 5_000 });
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

async function checkConfigAndPackages(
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

  const wrapperPackages = [
    "@interactive-video-labs/react",
    "@interactive-video-labs/vue",
    "@interactive-video-labs/angular",
    "@interactive-video-labs/svelte",
  ];
  const presentWrappers = wrapperPackages.filter((name) => name in deps);
  const hasCore = "@interactive-video-labs/core" in deps;

  if (presentWrappers.length > 0 && !hasCore) {
    results.push({
      id: "core-wrapper-parity",
      label: "Core & wrapper parity",
      status: "fail",
      message: `Wrapper package(s) [${presentWrappers.join(", ")}] present without @interactive-video-labs/core.`,
    });
  } else if (hasCore) {
    results.push({
      id: "core-wrapper-parity",
      label: "Core & wrapper parity",
      status: "pass",
      message: `Found @interactive-video-labs/core (${deps["@interactive-video-labs/core"]})${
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

async function checkBackendHealth(backendUrl: string): Promise<DoctorCheckResult> {
  const healthUrl = `${backendUrl.replace(/\/+$/, "")}/health`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5_000);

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

async function checkOpenApiDrift(dest: string, openApiPath: string): Promise<DoctorCheckResult> {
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
  const expectedRoutes = ["/api/v1/transitions/validate", "/api/v1/decisions"];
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

export async function runDoctor(targetDir = ".", opts: DoctorOptions = {}): Promise<DoctorReport> {
  const dest = path.resolve(process.cwd(), targetDir);
  const checks: DoctorCheckResult[] = [];

  checks.push(await checkNodeRuntime());
  checks.push(await checkPnpm());
  checks.push(...(await checkConfigAndPackages(dest, opts.configPath)));

  if (opts.backendUrl) {
    checks.push(await checkBackendHealth(opts.backendUrl));
  }

  if (opts.openApiPath) {
    checks.push(await checkOpenApiDrift(dest, opts.openApiPath));
  }

  const passed = checks.filter((c) => c.status === "pass").length;
  const warnings = checks.filter((c) => c.status === "warn").length;
  const failures = checks.filter((c) => c.status === "fail").length;
  const healthy = opts.strict ? failures === 0 && warnings === 0 : failures === 0;

  const report: DoctorReport = {
    directory: dest,
    passed,
    warnings,
    failures,
    healthy,
    checks,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    console.log(
      `Doctor (${dest}): ${passed} passed, ${warnings} warning(s), ${failures} failure(s)`
    );
    for (const check of checks) {
      const tag = check.status === "pass" ? "PASS" : check.status === "warn" ? "WARN" : "FAIL";
      console.log(`  [${tag}] ${check.label}: ${check.message}`);
    }
  }

  if (!healthy) {
    process.exitCode = 1;
  }

  return report;
}