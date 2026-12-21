import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { validateProject, type ProjectBundle } from "./graph.js";

export type InteractionType =
  | "choice-video-segment-change"
  | "choice"
  | "text";

export interface ChoiceOption {
  id: string;
  label: string;
  targetSegmentId?: string;
  value?: string;
}

export interface CuePoint {
  id: string;
  time: number;
  subtitleMatch?: string;
  segmentId: string;
  interactionType: InteractionType | string;
  prompt: string;
  options?: ChoiceOption[];
  placeholder?: string;
  i18nKey?: string;
  payload?: Record<string, unknown>;
}

export interface VideoSegment {
  id: string;
  title: string;
  videoUrl: string;
  duration?: number;
  isEntry?: boolean;
  nextSegmentId?: string;
}

export type TranslationDictionary = Record<string, Record<string, string>>;

export interface IVLabsProjectBundle {
  version: string;
  entrySegmentId: string;
  segments: VideoSegment[];
  cues: CuePoint[];
  translations?: TranslationDictionary;
}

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

const EDITOR_ONLY_KEYS = [
  "nodePositions",
  "selectionState",
  "selectedSegmentId",
  "selectedCueId",
  "playheadTime",
] as const;

export function extractPersistenceBundle(raw: unknown): {
  bundle: IVLabsProjectBundle;
  strippedEditorKeys: string[];
} {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Bundle JSON must be a top-level object.");
  }

  const record = raw as Record<string, unknown>;
  if (!Array.isArray(record.segments) || !Array.isArray(record.cues)) {
    throw new Error('Bundle JSON must contain "segments" and "cues" arrays.');
  }

  const strippedEditorKeys = EDITOR_ONLY_KEYS.filter((k) => k in record);

  const segments: VideoSegment[] = record.segments.map((seg, idx) => {
    const s = (seg ?? {}) as Record<string, unknown>;
    const id = typeof s.id === "string" && s.id.trim() ? s.id : `segment-${idx + 1}`;
    return {
      id,
      title: typeof s.title === "string" ? s.title : id,
      videoUrl: typeof s.videoUrl === "string" ? s.videoUrl : "",
      ...(typeof s.duration === "number" ? { duration: s.duration } : {}),
      ...(typeof s.isEntry === "boolean" ? { isEntry: s.isEntry } : {}),
      ...(typeof s.nextSegmentId === "string" && s.nextSegmentId
        ? { nextSegmentId: s.nextSegmentId }
        : {}),
    };
  });

  const entrySegmentId =
    typeof record.entrySegmentId === "string" && record.entrySegmentId.trim()
      ? record.entrySegmentId
      : segments[0]?.id ?? "";

  const normalizedSegments = segments.map((seg) => ({
    ...seg,
    isEntry: seg.id === entrySegmentId || Boolean(seg.isEntry),
  }));

  const cues: CuePoint[] = record.cues.map((cue, idx) => {
    const c = (cue ?? {}) as Record<string, unknown>;
    return {
      id: typeof c.id === "string" && c.id.trim() ? c.id : `cue-${idx + 1}`,
      time: typeof c.time === "number" && Number.isFinite(c.time) ? c.time : 0,
      ...(typeof c.subtitleMatch === "string" && c.subtitleMatch
        ? { subtitleMatch: c.subtitleMatch }
        : {}),
      segmentId: typeof c.segmentId === "string" ? c.segmentId : entrySegmentId,
      interactionType:
        typeof c.interactionType === "string" ? c.interactionType : "choice",
      prompt: typeof c.prompt === "string" ? c.prompt : "",
      ...(Array.isArray(c.options)
        ? {
            options: c.options.map((opt, optIdx) => {
              const o = (opt ?? {}) as Record<string, unknown>;
              return {
                id: typeof o.id === "string" ? o.id : `opt-${optIdx + 1}`,
                label: typeof o.label === "string" ? o.label : "",
                ...(typeof o.targetSegmentId === "string" && o.targetSegmentId
                  ? { targetSegmentId: o.targetSegmentId }
                  : {}),
                ...(typeof o.value === "string" ? { value: o.value } : {}),
              };
            }),
          }
        : {}),
      ...(typeof c.placeholder === "string" ? { placeholder: c.placeholder } : {}),
      ...(typeof c.i18nKey === "string" ? { i18nKey: c.i18nKey } : {}),
      ...(c.payload && typeof c.payload === "object" && !Array.isArray(c.payload)
        ? { payload: structuredClone(c.payload as Record<string, unknown>) }
        : {}),
    };
  });

  const translations =
    record.translations &&
    typeof record.translations === "object" &&
    !Array.isArray(record.translations)
      ? (structuredClone(record.translations) as TranslationDictionary)
      : undefined;

  const bundle: IVLabsProjectBundle = {
    version:
      typeof record.version === "string" && record.version.trim()
        ? record.version
        : "0.1.0",
    entrySegmentId,
    segments: normalizedSegments,
    cues,
    ...(translations ? { translations } : {}),
  };

  return { bundle, strippedEditorKeys };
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