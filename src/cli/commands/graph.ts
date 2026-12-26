import type { Command } from "commander";
import { runGraphSimulate, runGraphValidate } from "../../commands/graph/index.js";
import { getGlobals } from "../program.js";
import { parsePositiveNumber } from "../parsers.js";

export function registerGraphCommands(program: Command): void {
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
        json: Boolean(getGlobals(program).json),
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
        json: Boolean(getGlobals(program).json),
      });
    });
}