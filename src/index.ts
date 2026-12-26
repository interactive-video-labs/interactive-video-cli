#!/usr/bin/env node
import { Command, InvalidArgumentError } from "commander";
import { runInit } from "./commands/init.js";
import { runLegacyCreate } from "./commands/create.js";
import { runMigrate } from "./commands/migrate/index.js";
import { runGraphSimulate, runGraphValidate } from "./commands/graph/index.js";
import { runBundleDiff, runBundlePack } from "./commands/bundle/index.js";
import {
  runSyncCheck,
  runSyncReplay,
  runSyncSession,
  runSyncValidateTransition,
} from "./commands/sync/index.js";
import { runWatchDebuggerImport, runWatchRoom } from "./commands/watch/index.js";
import { runDoctor } from "./commands/doctor/index.js";
import {
  loadIvLabsConfig,
  resolveBackendSyncProfile,
  type BackendKind,
  type WrapperKind,
} from "./config/ivlabsConfig.js";

import { detectPackageManager, runPackageInstall, type PackageManager } from "./utils/packageManager.js";
import path from "node:path";
import { parsePythonTool } from "./utils/pythonInstaller.js";

interface GlobalOptions {
  json?: boolean;
  config?: string;
  profile?: string;
}

const VALID_WRAPPERS: readonly WrapperKind[] = ["react", "vue", "angular", "svelte"];
const VALID_BACKENDS: readonly BackendKind[] = ["none", "fastapi", "flask"];
const VALID_PACKAGE_MANAGERS = new Set<PackageManager>(["npm", "pnpm", "yarn"]);

function parseWrapper(value: string): WrapperKind {
  const normalized = value.toLowerCase().replace(/^@interactive-video-labs\//, "");
  if ((VALID_WRAPPERS as readonly string[]).includes(normalized)) {
    return normalized as WrapperKind;
  }
  throw new InvalidArgumentError(`Expected wrapper one of: ${VALID_WRAPPERS.join(", ")}`);
}

function parseBackend(value: string): BackendKind {
  const normalized = value.toLowerCase().replace(/^interactive-video-labs-/, "");
  if ((VALID_BACKENDS as readonly string[]).includes(normalized)) {
    return normalized as BackendKind;
  }
  throw new InvalidArgumentError(`Expected backend one of: ${VALID_BACKENDS.join(", ")}`);
}

function parsePackageManager(value: string): PackageManager {
  const normalized = value.trim().toLowerCase();
  if (!VALID_PACKAGE_MANAGERS.has(normalized as PackageManager)) {
    throw new InvalidArgumentError(
      `Unsupported package manager "${value}". Expected one of: npm, pnpm, yarn.`
    );
  }
  return normalized as PackageManager;
}

function parsePositiveNumber(value: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new InvalidArgumentError(`Expected a positive number, got "${value}"`);
  }
  return parsed;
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
  .description("Initialize an Interactive Video Labs project")
  .option("-w, --wrapper <wrapper>", "Frontend wrapper (react | vue | angular | svelte)")
  .option("-b, --backend <backend>", "Backend adapter (none | fastapi | flask)")
  .option("--backend-url <url>", "Backend base URL")
  .option("--starter-bundle", "Create starter lesson bundle (bundle.json)")
  .option("--schema", "Write JSON Schema file (ivlabs.schema.json)")
  .option("--templates", "Scaffold wrapper & backend starter templates")
  .option("--no-templates", "Skip wrapper & backend starter templates")
  .option("--install", "Install dependencies after scaffolding")
  .option("--pm <manager>", "Package manager (npm | pnpm | yarn)", parsePackageManager)
  .option("--python-install", "Install Python backend dependencies when a backend is selected")
  .option("--py-tool <tool>", "uv | pip | poetry", parsePythonTool)
  .option("--dry-run-install", "Print install command without executing")
  .option("-y, --yes", "Non-interactive defaults")
  .option("--no-interactive", "Disable interactive prompts")
  .action(async (dir: string | undefined, opts) => {
    const globals = program.optsWithGlobals<{ profile?: string; json?: boolean }>();
    await runInit(dir, {
      wrapper: opts.wrapper,
      backend: opts.backend,
      profile: globals.profile,
      backendUrl: opts.backendUrl,
      starterBundle: opts.starterBundle,
      writeSchema: opts.schema,
      writeTemplates: opts.templates,
      install: opts.install,
      pm: opts.pm,
      pythonInstall: opts.pythonInstall,
      pyTool: opts.pyTool,
      dryRunInstall: Boolean(opts.dryRunInstall),
      yes: Boolean(opts.yes),
      interactive: opts.interactive,
      json: Boolean(globals.json),
    });
  });

program
  .command("create [dir]")
  .description("[Deprecated] Alias for `ivlabs init` (migrated from archived ivlabs-create)")
  .option("-w, --wrapper <type>", "react | vue | angular | svelte", parseWrapper, "react")
  .option("-b, --backend <type>", "none | fastapi | flask", parseBackend, "none")
  .option("-q, --quiet", "Suppress deprecation warning")
  .option("--install", "Install dependencies after scaffolding")
  .option("--pm <manager>", "npm | pnpm | yarn", parsePackageManager)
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
  .option("--max-steps <n>", "Maximum transition steps", parsePositiveNumber, 25)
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
  .option("--project <id>", "Optional project ID")
  .action(async (opts) => {
    const profile = await getSyncProfile();
    await runSyncValidateTransition(profile, {
      currentNode: opts.from,
      choiceId: opts.choice,
      allowedChoices: opts.allowed,
      sessionId: opts.session,
      projectId: opts.project,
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

//install dependencies subcommand for convenience, since ivlabs projects are often scaffolded without a package manager lockfile

program
  .command("install [packages...]")
  .description("Install dependencies using npm, pnpm, or yarn")
  .option("--pm <manager>", "npm | pnpm | yarn (auto-detected from lockfile if omitted)", parsePackageManager)
  .option("--cwd <dir>", "Target project directory", ".")
  .option("--dry-run", "Print the install command without executing")
  .action(async (packages: string[], opts) => {
    const cwd = path.resolve(process.cwd(), opts.cwd);
    const pm = opts.pm ?? (await detectPackageManager(cwd));
    const res = await runPackageInstall({
      cwd,
      pm,
      packages,
      dryRun: Boolean(opts.dryRun),
    });
    if (getGlobals().json) {
      process.stdout.write(`${JSON.stringify(res, null, 2)}\n`);
    }
  });
await program.parseAsync(process.argv);