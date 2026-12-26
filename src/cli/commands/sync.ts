import type { Command } from "commander";
import {
  runSyncCheck,
  runSyncReplay,
  runSyncSession,
  runSyncValidateTransition,
} from "../../commands/sync/index.js";
import { getGlobals, getSyncProfile } from "../program.js";

export function registerSyncCommands(program: Command): void {
  const syncCmd = program
    .command("sync")
    .description(
      "Verify FastAPI/Flask backend health, transitions, sessions, and decision replays"
    );

  syncCmd
    .command("check")
    .description("Check backend reachability and configured sync routes")
    .action(async () => {
      const profile = await getSyncProfile(program);
      await runSyncCheck(profile, { json: Boolean(getGlobals(program).json) });
    });

  syncCmd
    .command("transition")
    .description("Validate a node choice transition against server rules")
    .requiredOption("--from <node>", "Current node ID")
    .requiredOption("--choice <id>", "Submitted choice ID")
    .option("--allowed <ids...>", "Allowed choices for the current node")
    .option("--session <id>", "Optional session ID")
    .option("--project <id>", "Optional project ID")
    .action(async (opts) => {
      const profile = await getSyncProfile(program);
      await runSyncValidateTransition(profile, {
        currentNode: opts.from,
        choiceId: opts.choice,
        allowedChoices: opts.allowed,
        sessionId: opts.session,
        projectId: opts.project,
        json: Boolean(getGlobals(program).json),
      });
    });

  syncCmd
    .command("session <sessionId>")
    .description("Fetch persisted session state from the backend")
    .action(async (sessionId) => {
      const profile = await getSyncProfile(program);
      await runSyncSession(profile, sessionId, {
        json: Boolean(getGlobals(program).json),
      });
    });

  syncCmd
    .command("replay <ledger>")
    .description("Replay a recorded decision ledger against the backend")
    .option("--dry-run", "Validate entries without sending POST requests")
    .action(async (ledger, opts) => {
      const profile = await getSyncProfile(program);
      await runSyncReplay(profile, ledger, {
        dryRun: Boolean(opts.dryRun),
        json: Boolean(getGlobals(program).json),
      });
    });
}