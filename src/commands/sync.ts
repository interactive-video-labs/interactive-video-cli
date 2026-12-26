import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  BackendHttpClient,
  BackendHttpError,
  DEFAULT_BACKEND_ROUTES,
  type BackendAdapterKind,
  type BackendRouteTemplates,
} from "../adapters/backendHttp/index.js";

export type { BackendAdapterKind };
export type SyncRouteConfig = BackendRouteTemplates;

export interface BackendSyncProfile {
  name?: string;
  baseUrl: string;
  adapter: BackendAdapterKind;
  authToken?: string;
  timeoutMs?: number;
  routes?: Partial<SyncRouteConfig>;
}

export interface SyncCheckOptions {
  json?: boolean;
}

export interface TransitionCheckOptions {
  currentNode: string;
  choiceId: string;
  allowedChoices?: string[];
  sessionId?: string;
  projectId?: string;
  json?: boolean;
}

export interface ReplayOptions {
  dryRun?: boolean;
  json?: boolean;
}

export interface DecisionLedgerEntry {
  sessionId: string;
  projectId?: string;
  segmentId: string;
  cueId: string;
  interactionType: "choice" | "text" | "choice-video-segment-change" | string;
  response: string | string[] | Record<string, unknown>;
  targetSegmentId?: string;
  timestampSec?: number;
}

export interface SyncCheckReport {
  profile: string;
  adapter: BackendAdapterKind;
  baseUrl: string;
  reachable: boolean;
  status: number | null;
  latencyMs: number;
  checkedEndpoints: {
    health: string;
    validateTransition: string;
    recordDecision: string;
    sessionState: string;
  };
  error?: string;
}

export interface TransitionValidationResult {
  valid: boolean;
  reason?: string;
  normalizedTargetSegmentId?: string;
  raw?: unknown;
}

export interface ReplayReport {
  file: string;
  totalEntries: number;
  replayed: number;
  skipped: number;
  failed: number;
  dryRun: boolean;
  errors: Array<{ index: number; cueId: string; message: string }>;
}

export class SyncApiError extends Error {
  readonly status: number;
  readonly url: string;
  readonly details?: unknown;

  constructor(message: string, status: number, url: string, details?: unknown) {
    super(message);
    this.name = "SyncApiError";
    this.status = status;
    this.url = url;
    this.details = details;
  }
}

function createClient(profile: BackendSyncProfile): BackendHttpClient {
  return new BackendHttpClient({
    baseUrl: profile.baseUrl,
    adapter: profile.adapter,
    authToken: profile.authToken,
    timeoutMs: profile.timeoutMs,
    routes: profile.routes,
  });
}

function toSyncApiError(err: unknown): SyncApiError | null {
  if (err instanceof SyncApiError) return err;
  if (err instanceof BackendHttpError) {
    return new SyncApiError(err.message, err.status, err.url, err.details);
  }
  return null;
}

export async function runSyncCheck(
  profile: BackendSyncProfile,
  opts: SyncCheckOptions = {}
): Promise<SyncCheckReport> {
  const client = createClient(profile);
  const routes = client.getRouteTemplates();
  const started = performance.now();

  let reachable = false;
  let status: number | null = null;
  let error: string | undefined;

  try {
    const res = await client.checkHealth();
    reachable = true;
    status = res.status;
  } catch (err) {
    const apiErr = toSyncApiError(err);
    if (apiErr) {
      status = apiErr.status;
      error = apiErr.message;
    } else {
      error = (err as Error).message;
    }
  }

  const report: SyncCheckReport = {
    profile: profile.name ?? "default",
    adapter: profile.adapter,
    baseUrl: profile.baseUrl,
    reachable,
    status,
    latencyMs: Math.round(performance.now() - started),
    checkedEndpoints: {
      health: routes.health ?? DEFAULT_BACKEND_ROUTES.health,
      validateTransition: routes.validateTransition,
      recordDecision: routes.recordDecision,
      sessionState: routes.sessionState,
    },
    ...(error ? { error } : {}),
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else if (reachable) {
    console.log(
      `Sync check OK [${profile.adapter}:${report.profile}] ${profile.baseUrl} (${status}, ${report.latencyMs}ms)`
    );
  } else {
    console.error(
      `Sync check FAILED [${profile.adapter}:${report.profile}] ${profile.baseUrl}: ${error}`
    );
    process.exitCode = 1;
  }

  return report;
}

export async function runSyncValidateTransition(
  profile: BackendSyncProfile,
  opts: TransitionCheckOptions
): Promise<TransitionValidationResult> {
  const client = createClient(profile);

  let result: TransitionValidationResult;
  try {
    const res = await client.validateTransition({
      currentNode: opts.currentNode,
      choiceId: opts.choiceId,
      allowedChoices: opts.allowedChoices ?? [opts.choiceId],
      sessionId: opts.sessionId,
      projectId: opts.projectId,
    });
    result = res.data;
  } catch (err) {
    const apiErr = toSyncApiError(err);
    throw apiErr ?? err;
  }

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    console.log(
      `Transition ${opts.currentNode} --(${opts.choiceId})--> ${result.valid ? "VALID" : "INVALID"}${
        result.reason ? ` (${result.reason})` : ""
      }`
    );
  }

  if (!result.valid) {
    process.exitCode = 1;
  }

  return result;
}

export async function runSyncSession(
  profile: BackendSyncProfile,
  sessionId: string,
  opts: { json?: boolean } = {}
) {
  const client = createClient(profile);

  let data: Record<string, unknown>;
  try {
    const res = await client.getSessionState(sessionId);
    data = res.data as Record<string, unknown>;
  } catch (err) {
    const apiErr = toSyncApiError(err);
    throw apiErr ?? err;
  }

  if (opts.json) {
    process.stdout.write(`${JSON.stringify({ sessionId, state: data }, null, 2)}\n`);
  } else {
    console.log(`Session ${sessionId}:`);
    console.log(JSON.stringify(data, null, 2));
  }

  return data;
}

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

  const client = createClient(profile);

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