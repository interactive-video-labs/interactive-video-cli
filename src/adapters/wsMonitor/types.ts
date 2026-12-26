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