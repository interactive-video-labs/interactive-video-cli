import {
  formatLiveSyncEnvelope,
  startWsMonitor,
} from "../../adapters/wsMonitor/index.js";
import type { WatchRoomOptions } from "./types.js";

export async function runWatchRoom(opts: WatchRoomOptions): Promise<void> {
  const monitor = startWsMonitor({
    url: opts.url,
    roomId: opts.roomId,
    clientId: opts.clientId,
    role: "observer",
    token: opts.token,
    eventFilter: opts.eventFilter,
    outLogPath: opts.outLog,
    durationSec: opts.durationSec,
    reconnect: opts.reconnect,
    onStatusChange: (status, detail) => {
      if (!opts.json && (status === "open" || status === "reconnecting")) {
        console.error(`[ws:${status}] ${detail ?? ""}`.trim());
      }
    },
    onEnvelope: (envelope) => {
      if (opts.json) {
        process.stdout.write(`${JSON.stringify(envelope)}\n`);
      } else {
        console.log(formatLiveSyncEnvelope(envelope));
      }
    },
  });

  const onSigint = () => monitor.stop("SIGINT");
  process.once("SIGINT", onSigint);
  try {
    await monitor.done;
  } finally {
    process.removeListener("SIGINT", onSigint);
  }
}