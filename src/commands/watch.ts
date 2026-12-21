import { readFile, appendFile, mkdir } from "node:fs/promises";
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

export type PlayerLifecycleEventType =
  | "PLAYER_LOADED"
  | "VIDEO_STARTED"
  | "VIDEO_PAUSED"
  | "VIDEO_ENDED"
  | "CUE_TRIGGERED"
  | "INTERACTION_COMPLETED"
  | "ERROR";

export interface LiveSyncEnvelope<TPayload = Record<string, unknown>> {
  v?: number;
  type: LiveSyncEventType | string;
  roomId?: string;
  clientId?: string;
  timestamp?: number | string;
  payload?: TPayload;
}

export interface WatchRoomOptions {
  url: string;
  roomId: string;
  clientId?: string;
  token?: string;
  eventFilter?: string[];
  outLog?: string;
  durationSec?: number;
  reconnect?: boolean;
  json?: boolean;
}

export interface DebuggerLogEntry {
  event?: string;
  type?: string;
  state?: string;
  segmentId?: string;
  cueId?: string;
  playbackTime?: number;
  time?: number;
  wallClock?: string | number;
  timestamp?: string | number;
  payload?: Record<string, unknown>;
}

export interface DebuggerSummaryReport {
  file: string;
  entryCount: number;
  eventCounts: Record<string, number>;
  lifecycleCounts: Record<PlayerLifecycleEventType, number>;
  segmentDwellSec: Record<string, number>;
  errors: DebuggerLogEntry[];
}

const LIFECYCLE_EVENTS: readonly PlayerLifecycleEventType[] = [
  "PLAYER_LOADED",
  "VIDEO_STARTED",
  "VIDEO_PAUSED",
  "VIDEO_ENDED",
  "CUE_TRIGGERED",
  "INTERACTION_COMPLETED",
  "ERROR",
];

function formatLiveEvent(env: LiveSyncEnvelope): string {
  const ts = new Date().toISOString();
  const payload = env.payload ?? {};

  switch (env.type) {
    case "playback:sync": {
      const t = payload.currentTime ?? payload.time ?? "?";
      const playing = payload.isPlaying ?? payload.playing ?? "?";
      return `[${ts}] playback:sync t=${t}s playing=${playing}`;
    }
    case "poll:tally":
      return `[${ts}] poll:tally cue=${payload.cueId ?? "-"} counts=${JSON.stringify(payload.counts ?? {})}`;
    case "presence:update": {
      const count = Array.isArray(payload.participants) ? payload.participants.length : "?";
      return `[${ts}] presence:update participants=${count}`;
    }
    case "node:entered":
      return `[${ts}] node:entered node=${payload.nodeId ?? payload.segmentId ?? "-"}`;
    case "cue:triggered":
      return `[${ts}] cue:triggered cue=${payload.cueId ?? "-"}`;
    case "decision:submitted":
      return `[${ts}] decision:submitted cue=${payload.cueId ?? "-"} client=${env.clientId ?? "-"}`;
    case "analytics:updated":
      return `[${ts}] analytics:updated ${JSON.stringify(payload)}`;
    case "room:state":
      return `[${ts}] room:state snapshot received`;
    default:
      return `[${ts}] ${env.type} ${JSON.stringify(payload)}`;
  }
}

function buildSocketUrl(opts: WatchRoomOptions): string {
  const target = new URL(opts.url);
  target.searchParams.set("roomId", opts.roomId);
  if (opts.clientId) target.searchParams.set("clientId", opts.clientId);
  if (opts.token) target.searchParams.set("token", opts.token);
  return target.toString();
}

export async function runWatchRoom(opts: WatchRoomOptions): Promise<void> {
  const WebSocketCtor = (globalThis as unknown as { WebSocket?: typeof WebSocket }).WebSocket;
  if (!WebSocketCtor) {
    throw new Error("Global WebSocket is unavailable in this Node runtime; use Node 22+ or inject a client.");
  }

  const allowedTypes = opts.eventFilter && opts.eventFilter.length > 0 ? new Set(opts.eventFilter) : null;
  const resolvedLog = opts.outLog ? path.resolve(process.cwd(), opts.outLog) : null;

  if (resolvedLog) {
    await mkdir(path.dirname(resolvedLog), { recursive: true });
  }

  const wsUrl = buildSocketUrl(opts);
  const clientId = opts.clientId ?? `cli-watcher-${process.pid}`;
  let closedByUser = false;
  let reconnectAttempt = 0;

  const stopTimer =
    typeof opts.durationSec === "number" && opts.durationSec > 0
      ? setTimeout(() => {
          closedByUser = true;
        }, opts.durationSec * 1000)
      : null;

  const connect = () =>
    new Promise<void>((resolve, reject) => {
      const socket = new WebSocketCtor(wsUrl);

      if (stopTimer) {
        const origClear = () => clearTimeout(stopTimer);
        socket.addEventListener("close", origClear, { once: true });
      }

      socket.addEventListener("open", () => {
        reconnectAttempt = 0;
        const hello: LiveSyncEnvelope = {
          v: 1,
          type: "presence:update",
          roomId: opts.roomId,
          clientId,
          timestamp: Date.now(),
          payload: { role: "observer", status: "joined" },
        };
        socket.send(JSON.stringify(hello));

        if (!opts.json) {
          console.error(`Connected to room "${opts.roomId}" (${wsUrl})`);
        }
      });

      socket.addEventListener("message", async (event) => {
        const rawText = typeof event.data === "string" ? event.data : String(event.data);
        let parsed: LiveSyncEnvelope;

        try {
          parsed = JSON.parse(rawText) as LiveSyncEnvelope;
        } catch {
          return;
        }

        if (allowedTypes && !allowedTypes.has(parsed.type)) {
          return;
        }

        const envelopeWithMeta: LiveSyncEnvelope = {
          v: parsed.v ?? 1,
          ...parsed,
          roomId: parsed.roomId ?? opts.roomId,
        };

        if (resolvedLog) {
          await appendFile(resolvedLog, `${JSON.stringify(envelopeWithMeta)}\n`, "utf8");
        }

        if (opts.json) {
          process.stdout.write(`${JSON.stringify(envelopeWithMeta)}\n`);
        } else {
          console.log(formatLiveEvent(envelopeWithMeta));
        }
      });

      socket.addEventListener("error", (err) => {
        if (!opts.json) {
          console.error(`WebSocket error on room "${opts.roomId}":`, err);
        }
      });

      socket.addEventListener("close", async (ev) => {
        if (closedByUser || !opts.reconnect) {
          resolve();
          return;
        }

        reconnectAttempt++;
        const delayMs = Math.min(15_000, 500 * 2 ** Math.min(reconnectAttempt - 1, 5));
        if (!opts.json) {
          console.error(`Disconnected (code ${ev.code}); reconnecting in ${delayMs}ms...`);
        }
        await new Promise((r) => setTimeout(r, delayMs));

        if (closedByUser) {
          resolve();
          return;
        }

        try {
          await connect();
          resolve();
        } catch (err) {
          reject(err);
        }
      });
    });

  try {
    await connect();
  } finally {
    if (stopTimer) clearTimeout(stopTimer);
  }
}

function normalizeEntries(raw: unknown): DebuggerLogEntry[] {
  if (Array.isArray(raw)) return raw as DebuggerLogEntry[];
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.entries)) return obj.entries as DebuggerLogEntry[];
    if (Array.isArray(obj.events)) return obj.events as DebuggerLogEntry[];
    if (Array.isArray(obj.logs)) return obj.logs as DebuggerLogEntry[];
  }
  return [];
}

function toEpochMs(entry: DebuggerLogEntry): number | null {
  const candidate = entry.wallClock ?? entry.timestamp;
  if (typeof candidate === "number" && Number.isFinite(candidate)) return candidate;
  if (typeof candidate === "string") {
    const parsed = Date.parse(candidate);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

export async function runWatchDebuggerImport(
  logPath: string,
  opts: { json?: boolean } = {}
): Promise<DebuggerSummaryReport> {
  const resolvedPath = path.resolve(process.cwd(), logPath);
  const raw = JSON.parse(await readFile(resolvedPath, "utf8")) as unknown;
  const entries = normalizeEntries(raw);

  const eventCounts: Record<string, number> = {};
  const lifecycleCounts: Record<PlayerLifecycleEventType, number> = {
    PLAYER_LOADED: 0,
    VIDEO_STARTED: 0,
    VIDEO_PAUSED: 0,
    VIDEO_ENDED: 0,
    CUE_TRIGGERED: 0,
    INTERACTION_COMPLETED: 0,
    ERROR: 0,
  };
  const segmentDwellSec: Record<string, number> = {};
  const errors: DebuggerLogEntry[] = [];

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const name = (entry.event ?? entry.type ?? "UNKNOWN").toString();
    eventCounts[name] = (eventCounts[name] ?? 0) + 1;

    if ((LIFECYCLE_EVENTS as readonly string[]).includes(name)) {
      lifecycleCounts[name as PlayerLifecycleEventType] += 1;
    }

    if (name === "ERROR" || name.toLowerCase().includes("error")) {
      errors.push(entry);
    }

    const segId = entry.segmentId ?? (typeof entry.payload?.segmentId === "string" ? entry.payload.segmentId : undefined);
    const nextEntry = entries[i + 1];
    if (segId && nextEntry) {
      const t0 = toEpochMs(entry);
      const t1 = toEpochMs(nextEntry);
      if (t0 !== null && t1 !== null && t1 >= t0) {
        segmentDwellSec[segId] = Number(((segmentDwellSec[segId] ?? 0) + (t1 - t0) / 1000).toFixed(2));
      }
    }
  }

  const report: DebuggerSummaryReport = {
    file: resolvedPath,
    entryCount: entries.length,
    eventCounts,
    lifecycleCounts,
    segmentDwellSec,
    errors,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    console.log(`Debugger log (${path.basename(resolvedPath)}): ${entries.length} entries, ${errors.length} error(s)`);
    console.log("Lifecycle events:", lifecycleCounts);
    if (Object.keys(segmentDwellSec).length > 0) {
      console.log("Segment dwell (s):", segmentDwellSec);
    }
  }

  return report;
}