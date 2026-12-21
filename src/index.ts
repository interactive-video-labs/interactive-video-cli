#!/usr/bin/env node
import { Command } from "commander";
import { runInit } from "./commands/init.js";
import { runLegacyCreate } from "./commands/create.js";
import { runMigrate } from "./commands/migrate.js";
import { runGraphSimulate, runGraphValidate } from "./commands/graph.js";
import { runBundleDiff, runBundlePack } from "./commands/bundle.js";
import {
  runSyncCheck,
  runSyncReplay,
  runSyncSession,
  runSyncValidateTransition,
} from "./commands/sync.js";
import { runWatchDebuggerImport, runWatchRoom } from "./commands/watch.js";
import { runDoctor } from "./commands/doctor.js";
import { loadIvLabsConfig, resolveBackendSyncProfile } from "./config/ivlabsConfig.js";

interface GlobalOptions {
  json?: boolean;
  config?: string;
  profile?: string;
}

const program = new Command();

program
  .name("ivlabs")
  .description("Interactive Video Labs CLI — scaffolding, cue/graph checks, bundle hygiene, and sync")
  .version("0.1.0")
  .option("--json", "Output machine-readable JSON")
  .option("--config <path>", "Path to ivlabs.config.json")
  .option("--profile <name>", "Backend/environment profile name");

function getGlobals(): GlobalOptions {
  return program.opts<GlobalOptions>();
}

async function getSyncProfile() {
  const globals = getGlobals();
  const loaded = await loadIvLabsConfig({
    configPath: globals.config,
    profileName: globals.profile,
  });
  return resolveBackendSyncProfile(loaded, globals.profile);
}

// Scaffolding & legacy ivlabs-create compatibility
program
  .command("init [dir]")
  .description("Scaffold a new Interactive Video Labs project")
  .option("-w, --wrapper <type>", "react | vue | angular | svelte", "react")
  .option("-b, --backend <type>", "none | fastapi | flask", "none")
  .action(async (dir, opts) => {
    await runInit(dir, {
      wrapper: opts.wrapper,
      backend: opts.backend,
      json: Boolean(getGlobals().json),
    });
  });

program
  .command("create [dir]")
  .description("[Deprecated] Alias for `ivlabs init` (migrated from archived ivlabs-create)")
  .option("-w, --wrapper <type>", "react | vue | angular | svelte", "react")
  .option("-b, --backend <type>", "none | fastapi | flask", "none")
  .option("-q, --quiet", "Suppress deprecation warning")
  .action(async (dir, opts) => {
    await runLegacyCreate(dir, {
      wrapper: opts.wrapper,
      backend: opts.backend,
      quiet: Boolean(opts.quiet),
      json: Boolean(getGlobals().json),
    });
  });

program
  .command("migrate [dir]")
  .description("Migrate an existing ivlabs-create project/config to ivlabs.config.json")
  .option("--dry-run", "Preview changes without writing files")
  .option("--force", "Overwrite existing ivlabs.config.json")
  .action(async (dir, opts) => {
    await runMigrate(dir, {
      dryRun: Boolean(opts.dryRun),
      force: Boolean(opts.force),
      json: Boolean(getGlobals().json),
    });
  });

// Graph validation & simulation
const graphCmd = program
  .command("graph")
  .description("Validate and simulate interactive video branching graphs");

graphCmd
  .command("validate <bundle>")
  .description("Check segments, cues, reachability, and branch targets")
  .option("--strict", "Treat warnings as failures")
  .action(async (bundle, opts) => {
    await runGraphValidate(bundle, {
      strict: Boolean(opts.strict),
      json: Boolean(getGlobals().json),
    });
  });

graphCmd
  .command("simulate <bundle>")
  .description("Walk branching transitions and cues in the terminal")
  .option("--max-steps <n>", "Maximum transition steps", (v) => Number(v), 25)
  .option("--choice <value...>", "Scripted choice index or targetSegmentId per branch")
  .action(async (bundle, opts) => {
    await runGraphSimulate(bundle, {
      maxSteps: opts.maxSteps,
      choices: opts.choice,
      json: Boolean(getGlobals().json),
    });
  });

// Bundle hygiene & diffing
const bundleCmd = program
  .command("bundle")
  .description("Sanitize, validate, and diff IVLabsProjectBundle JSON files");

bundleCmd
  .command("pack <input>")
  .description("Strip editor metadata and write a clean persistence bundle")
  .option("-o, --out <file>", "Output bundle path")
  .option("--compact", "Emit minified JSON")
  .option("--no-validate", "Skip graph/cue validation before writing")
  .option("--strict", "Fail on validation warnings as well as errors")
  .action(async (inputFile, opts) => {
    await runBundlePack(inputFile, {
      out: opts.out,
      compact: Boolean(opts.compact),
      validate: Boolean(opts.validate),
      strict: Boolean(opts.strict),
      json: Boolean(getGlobals().json),
    });
  });

bundleCmd
  .command("diff <left> <right>")
  .description("Compare segments, cues, and translation locales between two bundles")
  .action(async (leftFile, rightFile) => {
    await runBundleDiff(leftFile, rightFile, {
      json: Boolean(getGlobals().json),
    });
  });

// Backend sync & decision replay
const syncCmd = program
  .command("sync")
  .description("Verify FastAPI/Flask backend health, transitions, sessions, and decision replays");

syncCmd
  .command("check")
  .description("Check backend reachability and configured sync routes")
  .action(async () => {
    const profile = await getSyncProfile();
    await runSyncCheck(profile, { json: Boolean(getGlobals().json) });
  });

syncCmd
  .command("transition")
  .description("Validate a node choice transition against server rules")
  .requiredOption("--from <node>", "Current node ID")
  .requiredOption("--choice <id>", "Submitted choice ID")
  .option("--allowed <ids...>", "Allowed choices for the current node")
  .option("--session <id>", "Optional session ID")
  .action(async (opts) => {
    const profile = await getSyncProfile();
    await runSyncValidateTransition(profile, {
      currentNode: opts.from,
      choiceId: opts.choice,
      allowedChoices: opts.allowed,
      sessionId: opts.session,
      json: Boolean(getGlobals().json),
    });
  });

syncCmd
  .command("session <sessionId>")
  .description("Fetch persisted session state from the backend")
  .action(async (sessionId) => {
    const profile = await getSyncProfile();
    await runSyncSession(profile, sessionId, {
      json: Boolean(getGlobals().json),
    });
  });

syncCmd
  .command("replay <ledger>")
  .description("Replay a recorded decision ledger against the backend")
  .option("--dry-run", "Validate entries without sending POST requests")
  .action(async (ledger, opts) => {
    const profile = await getSyncProfile();
    await runSyncReplay(profile, ledger, {
      dryRun: Boolean(opts.dryRun),
      json: Boolean(getGlobals().json),
    });
  });

// Live WebSocket room & debugger log inspection
const watchCmd = program
  .command("watch")
  .description("Monitor live WebSocket sync rooms and analyze exported timeline debugger logs");

watchCmd
  .command("room")
  .description("Subscribe to a live-sync WebSocket room (v1 protocol)")
  .requiredOption("--url <wssUrl>", "WebSocket endpoint URL")
  .requiredOption("--room <roomId>", "Live room / session ID")
  .option("--client <clientId>", "Observer client ID")
  .option("--token <token>", "Optional auth token query param")
  .option("--events <types...>", "Filter by event discriminator (e.g. poll:tally playback:sync)")
  .option("--out <ndjsonFile>", "Append received envelopes as NDJSON")
  .option("--duration <sec>", "Auto-stop after N seconds", (v) => Number(v))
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
      json: Boolean(getGlobals().json),
    });
  });

watchCmd
  .command("debugger <logFile>")
  .description("Summarize a JSON event log exported from IVLabsPlayer debugger")
  .action(async (logFile) => {
    await runWatchDebuggerImport(logFile, {
      json: Boolean(getGlobals().json),
    });
  });

// Workspace & ecosystem diagnostics
program
  .command("doctor [dir]")
  .description("Check runtime prerequisites, wrapper/core parity, legacy config, and backend/OpenAPI drift")
  .option("--backend-url <url>", "Optional backend base URL for /health check")
  .option("--openapi <path>", "Optional OpenAPI JSON file to check for expected sync routes")
  .option("--strict", "Treat warnings as failures")
  .action(async (dir, opts) => {
    const globals = getGlobals();
    const loaded = await loadIvLabsConfig({
      cwd: dir,
      configPath: globals.config,
      profileName: globals.profile,
    });
    const profile = resolveBackendSyncProfile(loaded, globals.profile);

    await runDoctor(dir, {
      configPath: loaded.configPath ?? globals.config,
      backendUrl: opts.backendUrl ?? (loaded.exists ? profile.baseUrl : process.env.IVLABS_BACKEND_URL),
      openApiPath: opts.openapi,
      strict: Boolean(opts.strict),
      json: Boolean(globals.json),
    });
  });

await program.parseAsync(process.argv);