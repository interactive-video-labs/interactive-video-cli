import { createProgram } from "./cli/program";
import { registerBundleCommands } from "./cli/commands/bundle";
import { registerGraphCommands } from "./cli/commands/graph";
import { registerScaffoldCommands } from "./cli/commands/scaffold";
import { registerSyncCommands } from "./cli/commands/sync";
import { registerWatchCommands } from "./cli/commands/watch";
import { registerWorkspaceCommands } from "./cli/commands/workspace";
import { printBanner } from "./utils/banner";

const program = createProgram();

const argv = process.argv.slice(2);
const skipBanner =
  argv.includes("--json") ||
  argv.includes("-h") ||
  argv.includes("--help") ||
  argv.includes("-v") ||
  argv.includes("--version") ||
  !process.stdout.isTTY;

if (!skipBanner) {
  printBanner({ version: program.version() });
}

registerScaffoldCommands(program);
registerGraphCommands(program);
registerBundleCommands(program);
registerSyncCommands(program);
registerWatchCommands(program);
registerWorkspaceCommands(program);

await program.parseAsync(process.argv);