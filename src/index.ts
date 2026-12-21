#!/usr/bin/env node
import { Command } from "commander";
import { runInit } from "./commands/init.js";
import { runLegacyCreate } from "./commands/create.js";

const program = new Command();

program
  .name("ivlabs")
  .description("Interactive Video Labs CLI — scaffolding, cue/graph checks, bundle hygiene, and sync")
  .version("0.1.0")
  .option("--json", "Output machine-readable JSON")
  .option("--config <path>", "Path to ivlabs.config.json")
  .option("--profile <name>", "Backend/environment profile name");

program
  .command("init [dir]")
  .description("Scaffold a new Interactive Video Labs project")
  .option("-w, --wrapper <type>", "react | vue | angular | svelte", "react")
  .option("-b, --backend <type>", "none | fastapi | flask", "none")
  .action(async (dir, opts) => {
    await runInit(dir, { ...opts, json: Boolean(program.opts().json) });
  });

program
  .command("create [dir]")
  .description("[Deprecated] Alias for `ivlabs init` (migrated from archived ivlabs-create)")
  .option("-w, --wrapper <type>", "react | vue | angular | svelte", "react")
  .option("-b, --backend <type>", "none | fastapi | flask", "none")
  .option("-q, --quiet", "Suppress deprecation warning")
  .action(async (dir, opts) => {
    await runLegacyCreate(dir, {
      ...opts,
      json: Boolean(program.opts().json),
    });
  });

await program.parseAsync(process.argv);