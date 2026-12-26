import { DEFAULT_BACKEND_ROUTES } from "../../adapters/backendHttp/index.js";
import { createSyncClient, toSyncApiError } from "./client.js";
import type {
  BackendSyncProfile,
  SyncCheckOptions,
  SyncCheckReport,
} from "./types.js";

export async function runSyncCheck(
  profile: BackendSyncProfile,
  opts: SyncCheckOptions = {}
): Promise<SyncCheckReport> {
  const client = createSyncClient(profile);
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