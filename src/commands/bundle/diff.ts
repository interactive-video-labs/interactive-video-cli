import { readFile } from "node:fs/promises";
import path from "node:path";
import { extractPersistenceBundle } from "./pack.js";
import type { BundleDiffReport, DiffOptions } from "./types.js";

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