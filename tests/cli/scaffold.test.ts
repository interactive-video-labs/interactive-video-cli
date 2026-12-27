import { beforeEach, describe, expect, it, vi } from "vitest";
import { createProgram } from "../../src/cli/program";
import { registerScaffoldCommands } from "../../src/cli/commands/scaffold";
import { runInit } from "../../src/commands/init";
import { runLegacyCreate } from "../../src/commands/create";
import { runMigrate } from "../../src/commands/migrate/index";

vi.mock("../../src/commands/init.js", () => ({ runInit: vi.fn() }));
vi.mock("../../src/commands/create.js", () => ({ runLegacyCreate: vi.fn() }));
vi.mock("../../src/commands/migrate/index.js", () => ({ runMigrate: vi.fn() }));

describe("cli/commands/scaffold", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("forwards init options and global flags to runInit", async () => {
    const program = createProgram();
    registerScaffoldCommands(program);

    await program.parseAsync([
      "node",
      "ivlabs",
      "--json",
      "--profile",
      "prod",
      "init",
      "./app",
      "-w",
      "vue",
      "-b",
      "fastapi",
      "--no-templates",
      "--dry-run-install",
      "-y",
    ]);

    expect(runInit).toHaveBeenCalledWith("./app", {
      wrapper: "vue",
      lang: undefined,
      backend: "fastapi",
      profile: "prod",
      backendUrl: undefined,
      starterBundle: undefined,
      writeSchema: undefined,
      writeTemplates: false,
      install: undefined,
      pm: undefined,
      pythonInstall: undefined,
      pyTool: undefined,
      dryRunInstall: true,
      yes: true,
      interactive: true,
      json: true,
    });
  });

  it("parses and forwards --lang to runInit", async () => {
    const program = createProgram();
    registerScaffoldCommands(program);

    await program.parseAsync([
      "node",
      "ivlabs",
      "init",
      "./js-app",
      "-w",
      "react",
      "-l",
      "javascript",
      "-y",
    ]);

    expect(runInit).toHaveBeenCalledWith(
      "./js-app",
      expect.objectContaining({
        wrapper: "react",
        lang: "js",
        yes: true,
      })
    );
  });

  it("calls runLegacyCreate with defaults and global json flag (documents dropped install/pm)", async () => {
    const program = createProgram();
    registerScaffoldCommands(program);

    await program.parseAsync([
      "node",
      "ivlabs",
      "--json",
      "create",
      "./legacy",
      "-q",
      "--install",
      "--pm",
      "pnpm",
    ]);

    expect(runLegacyCreate).toHaveBeenCalledWith("./legacy", {
      wrapper: "react",
      backend: "none",
      quiet: true,
      json: true,
    });
  });

  it("forwards dryRun, force, and json to runMigrate", async () => {
    const program = createProgram();
    registerScaffoldCommands(program);

    await program.parseAsync(["node", "ivlabs", "--json", "migrate", "./proj", "--dry-run", "--force"]);

    expect(runMigrate).toHaveBeenCalledWith("./proj", {
      dryRun: true,
      force: true,
      json: true,
    });
  });
});