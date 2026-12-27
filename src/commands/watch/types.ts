export type {
  LiveSyncEnvelope,
  LiveSyncEventType,
} from "../../adapters/wsMonitor/types";

export type PlayerLifecycleEventType =
  | "PLAYER_LOADED"
  | "VIDEO_STARTED"
  | "VIDEO_PAUSED"
  | "VIDEO_ENDED"
  | "CUE_TRIGGERED"
  | "INTERACTION_COMPLETED"
  | "ERROR";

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