import type { Command } from "commander";
import { runWatchDebuggerImport, runWatchRoom } from "../../commands/watch/index.js";
import { getGlobals } from "../program.js";
import { parsePositiveNumber } from "../parsers.js";

export function registerWatchCommands(program: Command): void {
  const watchCmd = program
    .command("watch")
    .description(
      "Monitor live WebSocket sync rooms and analyze exported timeline debugger logs"
    );

  watchCmd
    .command("room")
    .description("Subscribe to a live-sync WebSocket room (v1 protocol)")
    .requiredOption("--url <wssUrl>", "WebSocket endpoint URL")
    .requiredOption("--room <roomId>", "Live room / session ID")
    .option("--client <clientId>", "Observer client ID")
    .option("--token <token>", "Optional auth token query param")
    .option("--events <types...>", "Filter by event discriminator (e.g. poll:tally playback:sync)")
    .option("--out <ndjsonFile>", "Append received envelopes as NDJSON")
    .option("--duration <sec>", "Auto-stop after N seconds", parsePositiveNumber)
    .option("--no-reconnect", "Exit immediately on disconnect")
    .action(async (opts) => {
      await runWatchRoom({
        url: opts.url,
        roomId: opts.room,
        clientId: opts.client,
        token: opts.token,
        eventFilter: opts.events,
        outLog: opts.out,
        durationSec: opts.duration,
        reconnect: Boolean(opts.reconnect),
        json: Boolean(getGlobals(program).json),
      });
    });

  watchCmd
    .command("debugger <logFile>")
    .description("Summarize a JSON event log exported from IVLabsPlayer debugger")
    .action(async (logFile) => {
      await runWatchDebuggerImport(logFile, {
        json: Boolean(getGlobals(program).json),
      });
    });
}