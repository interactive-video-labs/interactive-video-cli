import { readFile } from "node:fs/promises";
import path from "node:path";
import type {
  DebuggerLogEntry,
  DebuggerSummaryReport,
  PlayerLifecycleEventType,
} from "./types.js";

const LIFECYCLE_EVENTS: readonly PlayerLifecycleEventType[] = [
  "PLAYER_LOADED",
  "VIDEO_STARTED",
  "VIDEO_PAUSED",
  "VIDEO_ENDED",
  "CUE_TRIGGERED",
  "INTERACTION_COMPLETED",
  "ERROR",
];

export function normalizeEntries(raw: unknown): DebuggerLogEntry[] {
  if (Array.isArray(raw)) return raw as DebuggerLogEntry[];
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.entries)) return obj.entries as DebuggerLogEntry[];
    if (Array.isArray(obj.events)) return obj.events as DebuggerLogEntry[];
    if (Array.isArray(obj.logs)) return obj.logs as DebuggerLogEntry[];
  }
  return [];
}

export function toEpochMs(entry: DebuggerLogEntry): number | null {
  const candidate = entry.wallClock ?? entry.timestamp;
  if (typeof candidate === "number" && Number.isFinite(candidate)) return candidate;
  if (typeof candidate === "string") {
    const parsed = Date.parse(candidate);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

export async function runWatchDebuggerImport(
  logPath: string,
  opts: { json?: boolean } = {}
): Promise<DebuggerSummaryReport> {
  const resolvedPath = path.resolve(process.cwd(), logPath);
  const raw = JSON.parse(await readFile(resolvedPath, "utf8")) as unknown;
  const entries = normalizeEntries(raw);

  const eventCounts: Record<string, number> = {};
  const lifecycleCounts: Record<PlayerLifecycleEventType, number> = {
    PLAYER_LOADED: 0,
    VIDEO_STARTED: 0,
    VIDEO_PAUSED: 0,
    VIDEO_ENDED: 0,
    CUE_TRIGGERED: 0,
    INTERACTION_COMPLETED: 0,
    ERROR: 0,
  };
  const segmentDwellSec: Record<string, number> = {};
  const errors: DebuggerLogEntry[] = [];

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const name = (entry.event ?? entry.type ?? "UNKNOWN").toString();
    eventCounts[name] = (eventCounts[name] ?? 0) + 1;

    if ((LIFECYCLE_EVENTS as readonly string[]).includes(name)) {
      lifecycleCounts[name as PlayerLifecycleEventType] += 1;
    }

    if (name === "ERROR" || name.toLowerCase().includes("error")) {
      errors.push(entry);
    }

    const segId =
      entry.segmentId ??
      (typeof entry.payload?.segmentId === "string"
        ? entry.payload.segmentId
        : undefined);
    const nextEntry = entries[i + 1];
    if (segId && nextEntry) {
      const t0 = toEpochMs(entry);
      const t1 = toEpochMs(nextEntry);
      if (t0 !== null && t1 !== null && t1 >= t0) {
        segmentDwellSec[segId] = Number(
          ((segmentDwellSec[segId] ?? 0) + (t1 - t0) / 1000).toFixed(2)
        );
      }
    }
  }

  const report: DebuggerSummaryReport = {
    file: resolvedPath,
    entryCount: entries.length,
    eventCounts,
    lifecycleCounts,
    segmentDwellSec,
    errors,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    console.log(
      `Debugger log (${path.basename(resolvedPath)}): ${entries.length} entries, ${errors.length} error(s)`
    );
    console.log("Lifecycle events:", lifecycleCounts);
    if (Object.keys(segmentDwellSec).length > 0) {
      console.log("Segment dwell (s):", segmentDwellSec);
    }
  }

  return report;
}