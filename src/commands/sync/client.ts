import {
  BackendHttpClient,
  BackendHttpError,
} from "../../adapters/backendHttp/index.js";
import type { BackendSyncProfile } from "./types.js";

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

export function createSyncClient(profile: BackendSyncProfile): BackendHttpClient {
  return new BackendHttpClient({
    baseUrl: profile.baseUrl,
    adapter: profile.adapter,
    authToken: profile.authToken,
    timeoutMs: profile.timeoutMs,
    routes: profile.routes,
  });
}

export function toSyncApiError(err: unknown): SyncApiError | null {
  if (err instanceof SyncApiError) return err;
  if (err instanceof BackendHttpError) {
    return new SyncApiError(err.message, err.status, err.url, err.details);
  }
  return null;
}