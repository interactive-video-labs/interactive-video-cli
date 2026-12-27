import { readFileSync } from "node:fs";
import { Command } from "commander";
import {
  loadIvLabsConfig,
  resolveBackendSyncProfile,
} from "../config/ivlabsConfig";

export interface GlobalOptions {
  json?: boolean;
  config?: string;
  profile?: string;
}

function readCliVersion(): string {
  try {
    const pkgUrl = new URL("../../package.json", import.meta.url);
    const pkg = JSON.parse(readFileSync(pkgUrl, "utf8")) as { version?: string };
    return pkg.version ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}

export const CLI_VERSION = readCliVersion();

export function createProgram(): Command {
  return new Command()
    .name("ivlabs")
    .description(
      "Interactive Video Labs CLI — scaffolding, cue/graph checks, bundle hygiene, and sync"
    )
    .version(CLI_VERSION, "-v, --version", "Output the current CLI version")
    .option("--json", "Output machine-readable JSON")
    .option("--config <path>", "Path to ivlabs.config.json")
    .option("--profile <name>", "Backend/environment profile name");
}

export function getGlobals(program: Command): GlobalOptions {
  return program.opts<GlobalOptions>();
}

export async function getSyncProfile(program: Command) {
  const globals = getGlobals(program);
  const loaded = await loadIvLabsConfig({
    configPath: globals.config,
    profileName: globals.profile,
  });
  return resolveBackendSyncProfile(loaded, globals.profile);
}