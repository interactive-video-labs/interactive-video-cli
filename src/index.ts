import { createProgram } from "./cli/program";
import { registerBundleCommands } from "./cli/commands/bundle";
import { registerGraphCommands } from "./cli/commands/graph";
import { registerScaffoldCommands } from "./cli/commands/scaffold";
import { registerSyncCommands } from "./cli/commands/sync";
import { registerWatchCommands } from "./cli/commands/watch";
import { registerWorkspaceCommands } from "./cli/commands/workspace";

const program = createProgram();

registerScaffoldCommands(program);
registerGraphCommands(program);
registerBundleCommands(program);
registerSyncCommands(program);
registerWatchCommands(program);
registerWorkspaceCommands(program);

await program.parseAsync(process.argv);