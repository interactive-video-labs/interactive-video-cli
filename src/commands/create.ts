import { runInit, type InitOptions } from "./init.js";

export interface LegacyCreateOptions extends InitOptions {
  quiet?: boolean;
}

export async function runLegacyCreate(targetDir: string | undefined, opts: LegacyCreateOptions) {
  if (!opts.quiet && !opts.json) {
    process.stderr.write(
      "Warning: `ivlabs create` (from archived ivlabs-create) is deprecated; use `ivlabs init`.\n"
    );
  }
  return runInit(targetDir, opts);
}