import type { Command } from "commander";
import { runBundleDiff, runBundlePack } from "../../commands/bundle/index.js";
import { getGlobals } from "../program.js";

export function registerBundleCommands(program: Command): void {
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
        json: Boolean(getGlobals(program).json),
      });
    });

  bundleCmd
    .command("diff <left> <right>")
    .description("Compare segments, cues, and translation locales between two bundles")
    .action(async (leftFile, rightFile) => {
      await runBundleDiff(leftFile, rightFile, {
        json: Boolean(getGlobals(program).json),
      });
    });
}