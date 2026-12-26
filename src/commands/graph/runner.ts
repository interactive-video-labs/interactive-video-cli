import path from "node:path";
import { loadBundle } from "./loader.js";
import type { GraphValidateOptions, GraphValidateReport } from "./types.js";
import { validateProject } from "./validate.js";

export async function runGraphValidate(
  bundlePath: string,
  opts: GraphValidateOptions = {}
): Promise<GraphValidateReport> {
  const { resolvedPath, bundle } = await loadBundle(bundlePath);
  const issues = validateProject(bundle);
  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;
  const valid = opts.strict ? errorCount === 0 && warningCount === 0 : errorCount === 0;

  const report: GraphValidateReport = {
    file: resolvedPath,
    segmentCount: bundle.segments.length,
    cueCount: bundle.cues.length,
    entrySegmentId: bundle.entrySegmentId ?? bundle.segments[0]?.id ?? null,
    errorCount,
    warningCount,
    valid,
    issues,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    console.log(
      `Graph check (${path.basename(resolvedPath)}): ${report.segmentCount} segments, ${report.cueCount} cues — ${errorCount} error(s), ${warningCount} warning(s)`
    );
    for (const issue of issues) {
      const prefix = issue.severity === "error" ? "ERR " : "WARN";
      console.log(`  [${prefix}] ${issue.code}: ${issue.message}`);
    }
  }

  if (!valid) {
    process.exitCode = 1;
  }

  return report;
}