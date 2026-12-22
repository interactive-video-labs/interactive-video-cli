import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runInitInstallers } from "../../../src/commands/init/installers.js";

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "ivlabs-init-install-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true }))
  );
});

describe("runInitInstallers", () => {
  it("defaults to pip for a pyproject manifest when no tool is selected", async () => {
    const dest = await makeTempDir();
    const serverDir = path.join(dest, "server");
    await mkdir(serverDir);
    await writeFile(path.join(serverDir, "pyproject.toml"), "[project]\n");

    const result = await runInitInstallers({
      dest,
      backend: "fastapi",
      shouldInstall: false,
      shouldInstallPython: true,
      pm: undefined,
      pyTool: undefined,
      isInteractive: false,
      opts: { dryRunInstall: true },
    });

    expect(result.pythonInstallResult).toEqual({
      tool: "pip",
      cwd: serverDir,
      environment: ".venv",
      command: path.join(
        ".venv",
        process.platform === "win32" ? "Scripts/python.exe" : "bin/python"
      ),
      args: ["-m", "pip", "install", "."],
      exitCode: 0,
      dryRun: true,
    });
  });

  it("installs the selected Python tool from the generated backend manifest", async () => {
    const dest = await makeTempDir();
    const serverDir = path.join(dest, "server");
    await mkdir(serverDir);
    await writeFile(path.join(serverDir, "pyproject.toml"), "[tool.poetry]\n");

    const result = await runInitInstallers({
      dest,
      backend: "fastapi",
      shouldInstall: false,
      shouldInstallPython: true,
      pm: undefined,
      pyTool: "uv",
      isInteractive: false,
      opts: { dryRunInstall: true },
    });

    expect(result.pythonInstallResult).toEqual({
      tool: "uv",
      cwd: serverDir,
      environment: ".venv",
      command: "uv",
      args: [
        "pip",
        "install",
        "--python",
        path.join(
          serverDir,
          ".venv",
          process.platform === "win32" ? "Scripts/python.exe" : "bin/python"
        ),
        ".",
      ],
      exitCode: 0,
      dryRun: true,
    });
  });

  it("skips Python installation when declined", async () => {
    const dest = await makeTempDir();

    const result = await runInitInstallers({
      dest,
      backend: "fastapi",
      shouldInstall: false,
      shouldInstallPython: false,
      pm: undefined,
      pyTool: undefined,
      isInteractive: false,
      opts: {},
    });

    expect(result.pythonInstallResult).toBeNull();
  });
});
