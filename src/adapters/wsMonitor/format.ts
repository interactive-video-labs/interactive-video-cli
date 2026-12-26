import type { LiveRoomSnapshot, LiveSyncEnvelope } from "./types.js";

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

export function extractRoomSnapshot(roomId: string, env: LiveSyncEnvelope): LiveRoomSnapshot | null {
  if (env.type !== "room:state") return null;

  const payload = env.payload ?? {};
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
    updatedAt: new Date().toISOString(),
    raw: payload,
  };
}