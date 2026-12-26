import path from "node:path";
import {
  checkBackendHealth,
  checkConfigAndPackages,
  checkNodeRuntime,
  checkOpenApiDrift,
  checkPnpm,
} from "./checks.js";
import type { DoctorCheckResult, DoctorOptions, DoctorReport } from "./types.js";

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