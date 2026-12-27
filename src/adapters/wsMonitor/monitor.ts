import { DEFAULT_WS_MAX_RECONNECT_DELAY_MS } from "../../config/defaults";
import { extractRoomSnapshot } from "./format";
import { appendEnvelopeLog, resolveLogPath } from "./log";
import type {
  LiveRoomSnapshot,
  LiveSyncEnvelope,
  WsMonitorConfig,
  WsMonitorHandle,
  WsMonitorStats,
} from "./types";
import { buildLiveSyncUrl } from "./url";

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
  const maxReconnectDelayMs =
    config.maxReconnectDelayMs ?? DEFAULT_WS_MAX_RECONNECT_DELAY_MS;
  const allowedTypes =
    config.eventFilter && config.eventFilter.length > 0
      ? new Set(config.eventFilter)
      : null;

  const resolvedLogPath = resolveLogPath(config.outLogPath);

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

  const stop = (reason?: string) => {
    if (stopped) return;
    stopped = true;
    cleanupTimers();
    if (activeSocket && activeSocket.readyState <= WebSocketCtor.OPEN) {
      activeSocket.close(1000, "monitor stopped");
    }
    config.onStatusChange?.("closed", reason);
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
        await appendEnvelopeLog(resolvedLogPath, envelope);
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