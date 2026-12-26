#!/usr/bin/env node
import { createProgram } from "./cli/program.js";
import { registerBundleCommands } from "./cli/commands/bundle.js";
import { registerGraphCommands } from "./cli/commands/graph.js";
import { registerScaffoldCommands } from "./cli/commands/scaffold.js";
import { registerSyncCommands } from "./cli/commands/sync.js";
import { registerWatchCommands } from "./cli/commands/watch.js";
import { registerWorkspaceCommands } from "./cli/commands/workspace.js";

const program = createProgram();

registerScaffoldCommands(program);
registerGraphCommands(program);
registerBundleCommands(program);
registerSyncCommands(program);
registerWatchCommands(program);
registerWorkspaceCommands(program);

await program.parseAsync(process.argv);