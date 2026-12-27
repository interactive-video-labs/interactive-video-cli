import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createProgram } from "../../src/cli/program.js";
import { registerWorkspaceCommands } from "../../src/cli/commands/workspace.js";
import { runDoctor } from "../../src/commands/doctor/index.js";
import {
  loadIvLabsConfig,
  resolveBackendSyncProfile,
} from "../../src/config/ivlabsConfig.js";
import { detectPackageManager, runPackageInstall } from "../../src/utils/packageManager.js";

vi.mock("../../src/commands/doctor/index.js", () => ({ runDoctor: vi.fn() }));
vi.mock("../../src/config/ivlabsConfig.js", () => ({
  loadIvLabsConfig: vi.fn(),
  resolveBackendSyncProfile: vi.fn(),
}));
vi.mock("../../src/utils/packageManager.js", () => ({
  detectPackageManager: vi.fn(),
  runPackageInstall: vi.fn(),
}));

describe("cli/commands/workspace", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("resolves config/profile backendUrl when --backend-url is omitted in doctor", async () => {
    vi.mocked(loadIvLabsConfig).mockResolvedValue({
      exists: true,
      configPath: "/repo/ivlabs.config.json",
    } as never);
    vi.mocked(resolveBackendSyncProfile).mockReturnValue({
      baseUrl: "http://127.0.0.1:8000",
    } as never);

    const program = createProgram();
    registerWorkspaceCommands(program);

    await program.parseAsync(["node", "ivlabs", "--profile", "local", "doctor", "/repo", "--strict"]);

    expect(runDoctor).toHaveBeenCalledWith("/repo", {
      configPath: "/repo/ivlabs.config.json",
      backendUrl: "http://127.0.0.1:8000",
      openApiPath: undefined,
      strict: true,
      json: false,
    });
  });

  it("auto-detects package manager and prints JSON for install", async () => {
    const stdoutSpy = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const installResult = { pm: "pnpm", exitCode: 0, dryRun: true };

    vi.mocked(detectPackageManager).mockResolvedValue("pnpm" as never);
    vi.mocked(runPackageInstall).mockResolvedValue(installResult as never);

    const program = createProgram();
    registerWorkspaceCommands(program);

    await program.parseAsync(["node", "ivlabs", "--json", "install", "zod", "--cwd", "./sub", "--dry-run"]);

    expect(detectPackageManager).toHaveBeenCalledWith(path.resolve(process.cwd(), "./sub"));
    expect(runPackageInstall).toHaveBeenCalledWith({
      cwd: path.resolve(process.cwd(), "./sub"),
      pm: "pnpm",
      packages: ["zod"],
      dryRun: true,
    });
    expect(stdoutSpy).toHaveBeenCalledWith(`${JSON.stringify(installResult, null, 2)}\n`);
    stdoutSpy.mockRestore();
  });
});