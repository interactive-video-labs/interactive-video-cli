import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileExists } from "../../utils/fs.js";

export function stripEditorMetadata(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }

  const record = raw as Record<string, unknown>;
  const hasBundleShape =
    Array.isArray(record.segments) ||
    Array.isArray(record.cues) ||
    typeof record.entrySegmentId === "string";

  if (!hasBundleShape) {
    return null;
  }

  const {
    nodePositions: _nodePositions,
    selectionState: _selectionState,
    selectedSegmentId: _selectedSegmentId,
    selectedCueId: _selectedCueId,
    playheadTime: _playheadTime,
    ...cleanBundle
  } = record;

  return cleanBundle;
}

export async function sanitizeProjectBundles(
  dest: string,
  detectedSources: string[],
  warnings: string[],
  dryRun: boolean
): Promise<boolean> {
  let bundleSanitized = false;
  const bundleCandidates = ["ivlabs-project.json", "lesson.bundle.json"];

  for (const bundleName of bundleCandidates) {
    const bundlePath = path.join(dest, bundleName);
    if (!(await fileExists(bundlePath))) continue;

    detectedSources.push(bundleName);
    try {
      const parsed = JSON.parse(await readFile(bundlePath, "utf8"));
      const cleaned = stripEditorMetadata(parsed);
      if (cleaned) {
        if (!dryRun) {
          const outPath = path.join(dest, "ivlabs-bundle.clean.json");
          await writeFile(outPath, `${JSON.stringify(cleaned, null, 2)}\n`, "utf8");
        }
        bundleSanitized = true;
      }
    } catch (err) {
      warnings.push(`Failed to sanitize ${bundleName}: ${(err as Error).message}`);
    }
  }

  return bundleSanitized;
}