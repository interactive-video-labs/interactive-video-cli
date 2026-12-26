import { readFile } from "node:fs/promises";
import path from "node:path";
import { createSyncClient, toSyncApiError } from "./client.js";
import type {
  BackendSyncProfile,
  DecisionLedgerEntry,
  ReplayOptions,
  ReplayReport,
} from "./types.js";

export async function runSyncReplay(
  profile: BackendSyncProfile,
  ledgerPath: string,
  opts: ReplayOptions = {}
): Promise<ReplayReport> {
  const resolvedPath = path.resolve(process.cwd(), ledgerPath);
  const raw = JSON.parse(await readFile(resolvedPath, "utf8")) as unknown;

  const entries: DecisionLedgerEntry[] = Array.isArray(raw)
    ? (raw as DecisionLedgerEntry[])
    : Array.isArray((raw as { decisions?: unknown })?.decisions)
      ? ((raw as { decisions: DecisionLedgerEntry[] }).decisions)
      : [];

  if (entries.length === 0) {
    throw new Error(`No decision entries found in ${resolvedPath}.`);
  }

  const client = createSyncClient(profile);

  let replayed = 0;
  let skipped = 0;
  let failed = 0;
  const errors: ReplayReport["errors"] = [];

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (!entry.sessionId || !entry.cueId) {
      skipped++;
      errors.push({
        index: i,
        cueId: entry.cueId ?? "(missing)",
        message: "Skipped entry missing sessionId or cueId.",
      });
      continue;
    }

    if (opts.dryRun) {
      replayed++;
      continue;
    }

    try {
      await client.recordDecision(entry);
      replayed++;
    } catch (err) {
      const apiErr = toSyncApiError(err);
      failed++;
      errors.push({
        index: i,
        cueId: entry.cueId,
        message: apiErr?.message ?? (err instanceof Error ? err.message : String(err)),
      });
    }
  }

  const report: ReplayReport = {
    file: resolvedPath,
    totalEntries: entries.length,
    replayed,
    skipped,
    failed,
    dryRun: Boolean(opts.dryRun),
    errors,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    const prefix = opts.dryRun ? "[dry-run] " : "";
    console.log(
      `${prefix}Replay ${path.basename(resolvedPath)}: ${replayed}/${entries.length} replayed, ${skipped} skipped, ${failed} failed`
    );
    for (const err of errors) {
      console.error(`  [${err.index}] ${err.cueId}: ${err.message}`);
    }
  }

  if (failed > 0) {
    process.exitCode = 1;
  }

  return report;
}