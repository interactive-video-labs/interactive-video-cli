import type {
  BackendAdapterKind,
  BackendRouteTemplates,
} from "../../adapters/backendHttp/index.js";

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

export interface ReplayErrorEntry {
  index: number;
  cueId: string;
  message: string;
}

export interface ReplayReport {
  file: string;
  totalEntries: number;
  replayed: number;
  skipped: number;
  failed: number;
  dryRun: boolean;
  errors: ReplayErrorEntry[];
}