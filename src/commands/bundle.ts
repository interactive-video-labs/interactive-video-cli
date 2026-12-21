import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { validateProject, type ProjectBundle } from "./graph.js";
import {
  normalizeAndParseLessonBundle,
  type ChoiceOption,
  type CuePoint,
  type InteractionType,
  type LessonBundle as IVLabsProjectBundle,
  type TranslationDictionary,
  type VideoSegment,
} from "../schema/lessonBundle.js";

export type {
  ChoiceOption,
  CuePoint,
  InteractionType,
  IVLabsProjectBundle,
  TranslationDictionary,
  VideoSegment,
};

export interface PackOptions {
  out?: string;
  compact?: boolean;
  validate?: boolean;
  strict?: boolean;
  json?: boolean;
}

export interface DiffOptions {
  json?: boolean;
}

export interface BundlePackReport {
  input: string;
  output: string;
  version: string;
  entrySegmentId: string;
  segmentCount: number;
  cueCount: number;
  translationLocales: string[];
  strippedEditorKeys: string[];
  validationErrors: number;
  validationWarnings: number;
}

export interface BundleDiffReport {
  left: string;
  right: string;
  entrySegmentChanged: boolean;
  versionChanged: boolean;
  segments: {
    added: string[];
    removed: string[];
    changed: string[];
  };
  cues: {
    added: string[];
    removed: string[];
    changed: string[];
  };
  translationLocales: {
    added: string[];
    removed: string[];
  };
}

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

function diffMaps<T>(
  leftMap: Map<string, T>,
  rightMap: Map<string, T>
): { added: string[]; removed: string[]; changed: string[] } {
  const added: string[] = [];
  const removed: string[] = [];
  const changed: string[] = [];

  for (const key of rightMap.keys()) {
    if (!leftMap.has(key)) added.push(key);
  }
  for (const [key, leftVal] of leftMap.entries()) {
    const rightVal = rightMap.get(key);
    if (!rightVal) {
      removed.push(key);
    } else if (JSON.stringify(leftVal) !== JSON.stringify(rightVal)) {
      changed.push(key);
    }
  }

  return {
    added: added.sort(),
    removed: removed.sort(),
    changed: changed.sort(),
  };
}

export async function runBundleDiff(
  leftPath: string,
  rightPath: string,
  opts: DiffOptions = {}
): Promise<BundleDiffReport> {
  const resolvedLeft = path.resolve(process.cwd(), leftPath);
  const resolvedRight = path.resolve(process.cwd(), rightPath);

  const { bundle: left } = extractPersistenceBundle(
    JSON.parse(await readFile(resolvedLeft, "utf8"))
  );
  const { bundle: right } = extractPersistenceBundle(
    JSON.parse(await readFile(resolvedRight, "utf8"))
  );

  const leftSegments = new Map(left.segments.map((s) => [s.id, s]));
  const rightSegments = new Map(right.segments.map((s) => [s.id, s]));

  const leftCues = new Map(left.cues.map((c) => [c.id, c]));
  const rightCues = new Map(right.cues.map((c) => [c.id, c]));

  const leftLocales = new Set(Object.keys(left.translations ?? {}));
  const rightLocales = new Set(Object.keys(right.translations ?? {}));

  const report: BundleDiffReport = {
    left: resolvedLeft,
    right: resolvedRight,
    entrySegmentChanged: left.entrySegmentId !== right.entrySegmentId,
    versionChanged: left.version !== right.version,
    segments: diffMaps(leftSegments, rightSegments),
    cues: diffMaps(leftCues, rightCues),
    translationLocales: {
      added: [...rightLocales].filter((l) => !leftLocales.has(l)).sort(),
      removed: [...leftLocales].filter((l) => !rightLocales.has(l)).sort(),
    },
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    console.log(
      `Bundle diff: ${path.basename(resolvedLeft)} -> ${path.basename(resolvedRight)}`
    );
    console.log(
      `  version changed: ${report.versionChanged} | entry changed: ${report.entrySegmentChanged}`
    );
    console.log(
      `  segments: +${report.segments.added.length} -${report.segments.removed.length} ~${report.segments.changed.length}`
    );
    console.log(
      `  cues:     +${report.cues.added.length} -${report.cues.removed.length} ~${report.cues.changed.length}`
    );
  }

  return report;
}