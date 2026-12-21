import { readFile } from "node:fs/promises";
import path from "node:path";

export type BackendAdapterKind = "fastapi" | "flask" | "custom";

export interface SyncRouteConfig {
  health: string;
  validateTransition: string;
  recordDecision: string;
  sessionState: string;
  projectBundle: string;
}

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
  json?: boolean;
}

export interface ReplayOptions {
  dryRun?: boolean;
  json?: boolean;
}

export interface DecisionLedgerEntry {
  sessionId: string;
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

const DEFAULT_ROUTES: SyncRouteConfig = {
  health: "/health",
  validateTransition: "/api/v1/transitions/validate",
  recordDecision: "/api/v1/decisions",
  sessionState: "/api/v1/sessions/{sessionId}",
  projectBundle: "/api/v1/projects/{projectId}",
};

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

function resolveRoutes(profile: BackendSyncProfile): SyncRouteConfig {
  return {
    ...DEFAULT_ROUTES,
    ...profile.routes,
  };
}

function buildUrl(baseUrl: string, routePath: string, params?: Record<string, string>): string {
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  let resolvedPath = routePath.startsWith("/") ? routePath : `/${routePath}`;

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      resolvedPath = resolvedPath.replace(`{${key}}`, encodeURIComponent(value));
    }
  }

  return `${normalizedBase}${resolvedPath}`;
}

async function requestJson<T>(
  profile: BackendSyncProfile,
  url: string,
  init: RequestInit = {}
): Promise<{ status: number; data: T }> {
  const timeoutMs = profile.timeoutMs ?? 10_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (init.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (profile.authToken) {
    headers.Authorization = `Bearer ${profile.authToken}`;
  }

  try {
    const response = await fetch(url, {
      ...init,
      headers: {
        ...headers,
        ...(init.headers as Record<string, string> | undefined),
      },
      signal: controller.signal,
    });

    const contentType = response.headers.get("content-type") ?? "";
    const parsed = contentType.includes("application/json")
      ? await response.json().catch(() => undefined)
      : await response.text().catch(() => undefined);

    if (!response.ok) {
      throw new SyncApiError(
        `[${profile.adapter}] Request failed (${response.status}) for ${url}`,
        response.status,
        url,
        parsed
      );
    }

    return { status: response.status, data: parsed as T };
  } finally {
    clearTimeout(timer);
  }
}

export async function runSyncCheck(
  profile: BackendSyncProfile,
  opts: SyncCheckOptions = {}
): Promise<SyncCheckReport> {
  const routes = resolveRoutes(profile);
  const healthUrl = buildUrl(profile.baseUrl, routes.health);
  const started = performance.now();

  let reachable = false;
  let status: number | null = null;
  let error: string | undefined;

  try {
    const res = await requestJson<unknown>(profile, healthUrl, { method: "GET" });
    reachable = true;
    status = res.status;
  } catch (err) {
    if (err instanceof SyncApiError) {
      status = err.status;
      error = err.message;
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
      health: routes.health,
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
  const routes = resolveRoutes(profile);
  const url = buildUrl(profile.baseUrl, routes.validateTransition);

  const payload = {
    current_node: opts.currentNode,
    choice_id: opts.choiceId,
    allowed_choices: opts.allowedChoices ?? [opts.choiceId],
    ...(opts.sessionId ? { session_id: opts.sessionId } : {}),
  };

  const { data } = await requestJson<Record<string, unknown>>(profile, url, {
    method: "POST",
    body: JSON.stringify(payload),
  });

  const result: TransitionValidationResult = {
    valid: Boolean(data?.valid),
    ...(typeof data?.reason === "string" ? { reason: data.reason } : {}),
    ...(typeof data?.normalized_target_segment_id === "string"
      ? { normalizedTargetSegmentId: data.normalized_target_segment_id }
      : typeof data?.normalizedTargetSegmentId === "string"
        ? { normalizedTargetSegmentId: data.normalizedTargetSegmentId }
        : {}),
    raw: data,
  };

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
  const routes = resolveRoutes(profile);
  const url = buildUrl(profile.baseUrl, routes.sessionState, { sessionId });
  const { data } = await requestJson<Record<string, unknown>>(profile, url, { method: "GET" });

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

  const routes = resolveRoutes(profile);
  const url = buildUrl(profile.baseUrl, routes.recordDecision);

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
      await requestJson<unknown>(profile, url, {
        method: "POST",
        body: JSON.stringify(entry),
      });
      replayed++;
    } catch (err) {
      failed++;
      errors.push({
        index: i,
        cueId: entry.cueId,
        message: (err as Error).message,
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