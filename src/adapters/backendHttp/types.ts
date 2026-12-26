export type BackendAdapterKind = "fastapi" | "flask" | "custom";

export interface BackendRouteTemplates {
  health: string;
  validateTransition: string;
  recordDecision: string;
  sessionState: string;
  projectBundle: string;
}

export interface BackendHttpConfig {
  baseUrl: string;
  adapter?: BackendAdapterKind;
  authToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  routes?: Partial<BackendRouteTemplates>;
}

export interface TransitionValidationPayload {
  currentNode: string;
  choiceId: string;
  allowedChoices?: string[];
  sessionId?: string;
  projectId?: string;
}

export interface TransitionValidationResponse {
  valid: boolean;
  reason?: string;
  normalizedTargetSegmentId?: string;
  raw?: unknown;
}

export interface DecisionRecordPayload {
  sessionId: string;
  projectId?: string;
  segmentId: string;
  cueId: string;
  interactionType: "choice" | "text" | "choice-video-segment-change" | string;
  response: string | string[] | Record<string, unknown>;
  targetSegmentId?: string;
  timestampSec?: number;
}

export interface SessionStateResponse {
  sessionId: string;
  currentSegmentId?: string;
  decisions?: Array<{
    cueId: string;
    segmentId: string;
    targetSegmentId?: string;
    recordedAt?: string;
  }>;
  [key: string]: unknown;
}

export interface HttpResult<T> {
  status: number;
  url: string;
  data: T;
}

export const DEFAULT_BACKEND_ROUTES: BackendRouteTemplates = {
  health: "/health",
  validateTransition: "/api/v1/transitions/validate",
  recordDecision: "/api/v1/decisions",
  sessionState: "/api/v1/sessions/{sessionId}",
  projectBundle: "/api/v1/projects/{projectId}",
};