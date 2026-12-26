import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  normalizeAndParseLessonBundle,
  type LessonBundle as IVLabsProjectBundle,
} from "../../schema/lessonBundle.js";
import { validateProject, type ProjectBundle } from "../graph/index.js";
import type { BundlePackReport, PackOptions } from "./types.js";

export function extractPersistenceBundle(raw: unknown): {
  bundle: IVLabsProjectBundle;
  strippedEditorKeys: string[];
} {
  return normalizeAndParseLessonBundle(raw);
}

export async function runBundlePack(
  inputPath: string,
  opts: PackOptions = {}
): Promise<BundlePackReport> {
  const resolvedInput = path.resolve(process.cwd(), inputPath);
  const raw = JSON.parse(await readFile(resolvedInput, "utf8")) as unknown;
  const { bundle, strippedEditorKeys } = extractPersistenceBundle(raw);

  const shouldValidate = opts.validate ?? true;
  let errorCount = 0;
  let warningCount = 0;

  if (shouldValidate) {
    const issues = validateProject(bundle as unknown as ProjectBundle);
    errorCount = issues.filter((i) => i.severity === "error").length;
    warningCount = issues.filter((i) => i.severity === "warning").length;

    const failed = opts.strict
      ? errorCount > 0 || warningCount > 0
      : errorCount > 0;

    if (failed) {
      throw new Error(
        `Bundle validation failed (${errorCount} error(s), ${warningCount} warning(s)).`
      );
    }
  }

  const resolvedOutput = path.resolve(
    process.cwd(),
    opts.out ??
      path.join(path.dirname(resolvedInput), "ivlabs-bundle.clean.json")
  );

  await mkdir(path.dirname(resolvedOutput), { recursive: true });
  const serialized = JSON.stringify(bundle, null, opts.compact ? 0 : 2);
  await writeFile(resolvedOutput, `${serialized}\n`, "utf8");

  const report: BundlePackReport = {
    input: resolvedInput,
    output: resolvedOutput,
    version: bundle.version,
    entrySegmentId: bundle.entrySegmentId,
    segmentCount: bundle.segments.length,
    cueCount: bundle.cues.length,
    translationLocales: Object.keys(bundle.translations ?? {}).sort(),
    strippedEditorKeys,
    validationErrors: errorCount,
    validationWarnings: warningCount,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    console.log(
      `Packed ${path.basename(resolvedInput)} -> ${resolvedOutput} (${report.segmentCount} segments, ${report.cueCount} cues)`
    );
    if (strippedEditorKeys.length > 0) {
      console.log(`Stripped editor metadata: ${strippedEditorKeys.join(", ")}`);
    }
  }

  return report;
}