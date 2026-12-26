import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ProjectBundle } from "./types.js";

export async function loadBundle(
  bundlePath: string
): Promise<{ resolvedPath: string; bundle: ProjectBundle }> {
  const resolvedPath = path.resolve(process.cwd(), bundlePath);
  const raw = JSON.parse(await readFile(resolvedPath, "utf8")) as Partial<ProjectBundle>;

  if (!Array.isArray(raw.segments) || !Array.isArray(raw.cues)) {
    throw new Error(
      `Invalid bundle at ${resolvedPath}: expected "segments" and "cues" arrays.`
    );
  }

  return {
    resolvedPath,
    bundle: {
      entrySegmentId: raw.entrySegmentId,
      segments: raw.segments,
      cues: raw.cues,
    },
  };
}