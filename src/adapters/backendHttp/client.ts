import { DEFAULT_HTTP_TIMEOUT_MS } from "../../config/defaults";
import { BackendHttpError } from "./errors";
import {
  DEFAULT_BACKEND_ROUTES,
  type BackendAdapterKind,
  type BackendHttpConfig,
  type BackendRouteTemplates,
  type DecisionRecordPayload,
  type HttpResult,
  type SessionStateResponse,
  type TransitionValidationPayload,
  type TransitionValidationResponse,
} from "./types";

export class BackendHttpClient {
  private readonly baseUrl: string;
  private readonly adapter: BackendAdapterKind;
  private readonly authToken?: string;
  private readonly extraHeaders: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly routes: BackendRouteTemplates;

  constructor(config: BackendHttpConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.adapter = config.adapter ?? "fastapi";
    this.authToken = config.authToken;
    this.extraHeaders = config.headers ?? {};
    this.timeoutMs = config.timeoutMs ?? DEFAULT_HTTP_TIMEOUT_MS;
    this.routes = {
      ...DEFAULT_BACKEND_ROUTES,
      ...config.routes,
    };
  }

  resolveUrl(routeTemplate: string, params?: Record<string, string>): string {
    let resolvedPath = routeTemplate.startsWith("/") ? routeTemplate : `/${routeTemplate}`;
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        resolvedPath = resolvedPath.replace(`{${key}}`, encodeURIComponent(value));
      }
    }
    return `${this.baseUrl}${resolvedPath}`;
  }

  getRouteTemplates(): BackendRouteTemplates {
    return { ...this.routes };
  }

  async request<T>(
    routeTemplate: string,
    options: {
      method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
      params?: Record<string, string>;
      body?: unknown;
      headers?: Record<string, string>;
    } = {}
  ): Promise<HttpResult<T>> {
    const url = this.resolveUrl(routeTemplate, options.params);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    const headers: Record<string, string> = {
      Accept: "application/json",
      ...this.extraHeaders,
      ...(options.headers ?? {}),
    };

    const hasBody = options.body !== undefined;
    if (hasBody && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    if (this.authToken && !headers.Authorization) {
      headers.Authorization = `Bearer ${this.authToken}`;
    }

    try {
      const response = await fetch(url, {
        method: options.method ?? "GET",
        headers,
        body: hasBody ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      const contentType = response.headers.get("content-type") ?? "";
      const payload = contentType.includes("application/json")
        ? await response.json().catch(() => undefined)
        : await response.text().catch(() => undefined);

      if (!response.ok) {
        throw new BackendHttpError(
          `[${this.adapter}] Request failed (${response.status}) for ${url}`,
          response.status,
          url,
          this.adapter,
          payload
        );
      }

      return {
        status: response.status,
        url,
        data: payload as T,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  checkHealth(): Promise<HttpResult<unknown>> {
    return this.request<unknown>(this.routes.health, { method: "GET" });
  }

  async validateTransition(
    payload: TransitionValidationPayload
  ): Promise<HttpResult<TransitionValidationResponse>> {
    const body = {
      current_node: payload.currentNode,
      choice_id: payload.choiceId,
      allowed_choices: payload.allowedChoices ?? [payload.choiceId],
      ...(payload.sessionId ? { session_id: payload.sessionId } : {}),
      ...(payload.projectId ? { project_id: payload.projectId } : {}),
    };

    const res = await this.request<Record<string, unknown>>(this.routes.validateTransition, {
      method: "POST",
      body,
    });

    const data = res.data ?? {};
    const normalizedTarget =
      typeof data.normalized_target_segment_id === "string"
        ? data.normalized_target_segment_id
        : typeof data.normalizedTargetSegmentId === "string"
          ? data.normalizedTargetSegmentId
          : undefined;

    return {
      status: res.status,
      url: res.url,
      data: {
        valid: Boolean(data.valid),
        ...(typeof data.reason === "string" ? { reason: data.reason } : {}),
        ...(normalizedTarget ? { normalizedTargetSegmentId: normalizedTarget } : {}),
        raw: data,
      },
    };
  }

  recordDecision(payload: DecisionRecordPayload): Promise<HttpResult<unknown>> {
    return this.request<unknown>(this.routes.recordDecision, {
      method: "POST",
      body: payload,
    });
  }

  getSessionState(sessionId: string): Promise<HttpResult<SessionStateResponse>> {
    return this.request<SessionStateResponse>(this.routes.sessionState, {
      method: "GET",
      params: { sessionId },
    });
  }

  getProjectBundle<TBundle = Record<string, unknown>>(projectId: string): Promise<HttpResult<TBundle>> {
    return this.request<TBundle>(this.routes.projectBundle, {
      method: "GET",
      params: { projectId },
    });
  }

  saveProjectBundle<TBundle = Record<string, unknown>>(
    projectId: string,
    bundle: TBundle
  ): Promise<HttpResult<TBundle>> {
    return this.request<TBundle>(this.routes.projectBundle, {
      method: "PUT",
      params: { projectId },
      body: bundle,
    });
  }
}

export function createBackendHttpClient(config: BackendHttpConfig): BackendHttpClient {
  return new BackendHttpClient(config);
}