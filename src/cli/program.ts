import { Command } from "commander";
import {
  loadIvLabsConfig,
  resolveBackendSyncProfile,
} from "../config/ivlabsConfig.js";

export interface GlobalOptions {
  json?: boolean;
  config?: string;
  profile?: string;
}

export function createProgram(): Command {
  return new Command()
    .name("ivlabs")
    .description(
      "Interactive Video Labs CLI — scaffolding, cue/graph checks, bundle hygiene, and sync"
    )
    .version("0.1.0")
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