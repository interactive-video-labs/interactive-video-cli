import path from "node:path";
import type { Command } from "commander";
import { runDoctor } from "../../commands/doctor/index.js";
import {
  loadIvLabsConfig,
  resolveBackendSyncProfile,
} from "../../config/ivlabsConfig.js";
import { detectPackageManager, runPackageInstall } from "../../utils/packageManager.js";
import { getGlobals } from "../program.js";
import { parsePackageManager } from "../parsers.js";

export function registerWorkspaceCommands(program: Command): void {
  program
    .command("doctor [dir]")
    .description(
      "Check runtime prerequisites, wrapper/core parity, legacy config, and backend/OpenAPI drift"
    )
    .option("--backend-url <url>", "Optional backend base URL for /health check")
    .option("--openapi <path>", "Optional OpenAPI JSON file to check for expected sync routes")
    .option("--strict", "Treat warnings as failures")
    .action(async (dir, opts) => {
      const globals = getGlobals(program);
      const loaded = await loadIvLabsConfig({
        cwd: dir,
        configPath: globals.config,
        profileName: globals.profile,
      });
      const profile = resolveBackendSyncProfile(loaded, globals.profile);

      await runDoctor(dir, {
        configPath: loaded.configPath ?? globals.config,
        backendUrl:
          opts.backendUrl ??
          (loaded.exists ? profile.baseUrl : process.env.IVLABS_BACKEND_URL),
        openApiPath: opts.openapi,
        strict: Boolean(opts.strict),
        json: Boolean(globals.json),
      });
    });

  // Convenience install subcommand since ivlabs projects are often scaffolded without a lockfile
  program
    .command("install [packages...]")
    .description("Install dependencies using npm, pnpm, or yarn")
    .option(
      "--pm <manager>",
      "npm | pnpm | yarn (auto-detected from lockfile if omitted)",
      parsePackageManager
    )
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
      if (getGlobals(program).json) {
        process.stdout.write(`${JSON.stringify(res, null, 2)}\n`);
      }
    });
}