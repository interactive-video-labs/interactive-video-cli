import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

export type LiveSyncEventType =
  | "room:state"
  | "playback:sync"
  | "cue:triggered"
  | "node:entered"
  | "decision:submitted"
  | "poll:tally"
  | "analytics:updated"
  | "presence:update";

export type LiveSyncRole = "host" | "participant" | "observer";

export interface LiveSyncEnvelope<TPayload = Record<string, unknown>> {
  v?: number;
  type: LiveSyncEventType | string;
  roomId?: string;
  clientId?: string;
  timestamp?: number | string;
  payload?: TPayload;
}

export interface LiveRoomSnapshot {
  roomId: string;
  currentSegmentId?: string;
  currentTime?: number;
  isPlaying?: boolean;
  participantCount?: number;
  updatedAt: string;
  raw?: unknown;
}

export interface WsMonitorStats {
  connectedCount: number;
  reconnectAttempts: number;
  messagesReceived: number;
  messagesFilteredOut: number;
  parseErrors: number;
  lastError?: string;
  lastMessageAt?: string;
}

export interface WsMonitorConfig {
  url: string;
  roomId: string;
  clientId?: string;
  role?: LiveSyncRole;
  token?: string;
  eventFilter?: readonly string[];
  outLogPath?: string;
  durationSec?: number;
  reconnect?: boolean;
  maxReconnectDelayMs?: number;
  sendJoinPresence?: boolean;
  webSocketImpl?: typeof WebSocket;
  onEnvelope?: (envelope: LiveSyncEnvelope) => void | Promise<void>;
  onRoomState?: (snapshot: LiveRoomSnapshot) => void;
  onStatusChange?: (status: "connecting" | "open" | "reconnecting" | "closed", detail?: string) => void;
}

export interface WsMonitorHandle {
  stop: (reason?: string) => void;
  getStats: () => Readonly<WsMonitorStats>;
  getRoomSnapshot: () => LiveRoomSnapshot | null;
  done: Promise<WsMonitorStats>;
}

export function buildLiveSyncUrl(config: Pick<WsMonitorConfig, "url" | "roomId" | "clientId" | "role" | "token">): string {
  const target = new URL(config.url);
  target.searchParams.set("roomId", config.roomId);
  if (config.clientId) target.searchParams.set("clientId", config.clientId);
  if (config.role) target.searchParams.set("role", config.role);
  if (config.token) target.searchParams.set("token", config.token);
  return target.toString();
}

export function formatLiveSyncEnvelope(env: LiveSyncEnvelope): string {
  const ts =
    typeof env.timestamp === "string"
      ? env.timestamp
      : typeof env.timestamp === "number"
        ? new Date(env.timestamp).toISOString()
        : new Date().toISOString();

  const payload = env.payload ?? {};

  switch (env.type) {
    case "room:state": {
      const seg = payload.currentSegmentId ?? payload.segmentId ?? "-";
      const t = payload.currentTime ?? payload.time ?? "-";
      return `[${ts}] room:state segment=${String(seg)} t=${String(t)}`;
    }
    case "playback:sync": {
      const t = payload.currentTime ?? payload.time ?? "?";
      const playing = payload.isPlaying ?? payload.playing ?? "?";
      return `[${ts}] playback:sync t=${String(t)}s playing=${String(playing)}`;
    }
    case "cue:triggered":
      return `[${ts}] cue:triggered cue=${String(payload.cueId ?? "-")}`;
    case "node:entered":
      return `[${ts}] node:entered node=${String(payload.nodeId ?? payload.segmentId ?? "-")}`;
    case "decision:submitted":
      return `[${ts}] decision:submitted cue=${String(payload.cueId ?? "-")} client=${env.clientId ?? "-"}`;
    case "poll:tally":
      return `[${ts}] poll:tally cue=${String(payload.cueId ?? "-")} counts=${JSON.stringify(payload.counts ?? {})}`;
    case "analytics:updated":
      return `[${ts}] analytics:updated ${JSON.stringify(payload)}`;
    case "presence:update": {
      const count = Array.isArray(payload.participants)
        ? payload.participants.length
        : payload.count ?? "?";
      return `[${ts}] presence:update participants=${String(count)}`;
    }
    default:
      return `[${ts}] ${env.type} ${JSON.stringify(payload)}`;
  }
}

function extractRoomSnapshot(roomId: string, env: LiveSyncEnvelope): LiveRoomSnapshot | null {
  const payload = env.payload ?? {};
  const updatedAt = new Date().toISOString();

  if (env.type === "room:state") {
    return {
      roomId,
      currentSegmentId:
        typeof payload.currentSegmentId === "string"
          ? payload.currentSegmentId
          : typeof payload.segmentId === "string"
            ? payload.segmentId
            : undefined,
      currentTime:
        typeof payload.currentTime === "number"
          ? payload.currentTime
          : typeof payload.time === "number"
            ? payload.time
            : undefined,
      isPlaying:
        typeof payload.isPlaying === "boolean"
          ? payload.isPlaying
          : typeof payload.playing === "boolean"
            ? payload.playing
            : undefined,
      participantCount: Array.isArray(payload.participants)
        ? payload.participants.length
        : typeof payload.participantCount === "number"
          ? payload.participantCount
          : undefined,
      updatedAt,
      raw: payload,
    };
  }

  return null;
}

export function startWsMonitor(config: WsMonitorConfig): WsMonitorHandle {
  const WebSocketCtor =
    config.webSocketImpl ??
    (globalThis as unknown as { WebSocket?: typeof WebSocket }).WebSocket;

  if (!WebSocketCtor) {
    throw new Error(
      "Global WebSocket is unavailable in this runtime; use Node 22+ or provide webSocketImpl."
    );
  }

  const clientId = config.clientId ?? `ivlabs-cli-${process.pid}`;
  const role = config.role ?? "observer";
  const reconnectEnabled = config.reconnect ?? true;
  const maxReconnectDelayMs = config.maxReconnectDelayMs ?? 15_000;
  const allowedTypes =
    config.eventFilter && config.eventFilter.length > 0
      ? new Set(config.eventFilter)
      : null;

  const resolvedLogPath = config.outLogPath
    ? path.resolve(process.cwd(), config.outLogPath)
    : null;

  const stats: WsMonitorStats = {
    connectedCount: 0,
    reconnectAttempts: 0,
    messagesReceived: 0,
    messagesFilteredOut: 0,
    parseErrors: 0,
  };

  let roomSnapshot: LiveRoomSnapshot | null = null;
  let activeSocket: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let durationTimer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;

  let resolveDone!: (value: WsMonitorStats) => void;
  const done = new Promise<WsMonitorStats>((resolve) => {
    resolveDone = resolve;
  });

  const cleanupTimers = () => {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (durationTimer) {
      clearTimeout(durationTimer);
      durationTimer = null;
    }
  };

  const stop = (_reason?: string) => {
    if (stopped) return;
    stopped = true;
    cleanupTimers();
    if (activeSocket && activeSocket.readyState <= WebSocketCtor.OPEN) {
      activeSocket.close(1000, "monitor stopped");
    }
    config.onStatusChange?.("closed", _reason);
    resolveDone({ ...stats });
  };

  const connect = () => {
    if (stopped) return;

    const wsUrl = buildLiveSyncUrl({
      url: config.url,
      roomId: config.roomId,
      clientId,
      role,
      token: config.token,
    });

    config.onStatusChange?.(stats.connectedCount === 0 ? "connecting" : "reconnecting", wsUrl);

    const socket = new WebSocketCtor(wsUrl);
    activeSocket = socket;

    socket.addEventListener("open", () => {
      if (stopped) {
        socket.close(1000, "monitor stopped");
        return;
      }

      stats.connectedCount += 1;
      stats.reconnectAttempts = 0;
      config.onStatusChange?.("open", config.roomId);

      if (config.sendJoinPresence ?? true) {
        const presenceEnvelope: LiveSyncEnvelope = {
          v: 1,
          type: "presence:update",
          roomId: config.roomId,
          clientId,
          timestamp: Date.now(),
          payload: { role, status: "joined" },
        };
        socket.send(JSON.stringify(presenceEnvelope));
      }
    });

    socket.addEventListener("message", async (event) => {
      if (stopped) return;

      const rawText = typeof event.data === "string" ? event.data : String(event.data);
      let parsed: LiveSyncEnvelope;

      try {
        parsed = JSON.parse(rawText) as LiveSyncEnvelope;
      } catch {
        stats.parseErrors += 1;
        return;
      }

      if (allowedTypes && !allowedTypes.has(parsed.type)) {
        stats.messagesFilteredOut += 1;
        return;
      }

      const envelope: LiveSyncEnvelope = {
        v: parsed.v ?? 1,
        ...parsed,
        roomId: parsed.roomId ?? config.roomId,
      };

      stats.messagesReceived += 1;
      stats.lastMessageAt = new Date().toISOString();

      const snapshot = extractRoomSnapshot(config.roomId, envelope);
      if (snapshot) {
        roomSnapshot = snapshot;
        config.onRoomState?.(snapshot);
      }

      if (resolvedLogPath) {
        await mkdir(path.dirname(resolvedLogPath), { recursive: true });
        await appendFile(resolvedLogPath, `${JSON.stringify(envelope)}\n`, "utf8");
      }

      await config.onEnvelope?.(envelope);
    });

    socket.addEventListener("error", () => {
      stats.lastError = `WebSocket error on room "${config.roomId}"`;
    });

    socket.addEventListener("close", (ev) => {
      if (activeSocket === socket) {
        activeSocket = null;
      }

      if (stopped || !reconnectEnabled) {
        stopped = true;
        cleanupTimers();
        config.onStatusChange?.("closed", `code=${ev.code}`);
        resolveDone({ ...stats });
        return;
      }

      stats.reconnectAttempts += 1;
      const backoffMs = Math.min(
        maxReconnectDelayMs,
        500 * 2 ** Math.min(stats.reconnectAttempts - 1, 5)
      );

      config.onStatusChange?.("reconnecting", `code=${ev.code}, retryInMs=${backoffMs}`);
      reconnectTimer = setTimeout(connect, backoffMs);
    });
  };

  if (typeof config.durationSec === "number" && config.durationSec > 0) {
    durationTimer = setTimeout(() => {
      stop("duration reached");
    }, config.durationSec * 1000);
  }

  connect();

  return {
    stop,
    getStats: () => ({ ...stats }),
    getRoomSnapshot: () => (roomSnapshot ? { ...roomSnapshot } : null),
    done,
  };
}