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