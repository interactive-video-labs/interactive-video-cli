import type { Command } from "commander";
import { runLegacyCreate } from "../../commands/create";
import { runInit } from "../../commands/init";
import { runMigrate } from "../../commands/migrate/index";
import { parsePythonTool } from "../../utils/pythonInstaller";
import { getGlobals } from "../program";
import {
  parseBackend,
  parseLanguage,
  parsePackageManager,
  parseWrapper,
} from "../parsers";

export function registerScaffoldCommands(program: Command): void {
  program
    .command("init [dir]")
    .description("Initialize an Interactive Video Labs project")
    .option("-w, --wrapper <wrapper>", "Frontend wrapper (react | vue | angular | svelte)")
    .option("-l, --lang <lang>", "Frontend language (ts | js)", parseLanguage)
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
        lang: opts.lang,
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
        json: Boolean(getGlobals(program).json),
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
        json: Boolean(getGlobals(program).json),
      });
    });
}