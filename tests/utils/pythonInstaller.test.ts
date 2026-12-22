import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildPythonInstallArgs,
  parsePythonTool,
  runPythonInstall,
} from "../../src/utils/pythonInstaller.js";

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "ivlabs-py-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true }))
  );
});

describe("parsePythonTool", () => {
  it("normalizes valid Python tools", () => {
    expect(parsePythonTool("uv")).toBe("uv");
    expect(parsePythonTool(" PIP ")).toBe("pip");
    expect(parsePythonTool("Poetry")).toBe("poetry");
  });

  it("rejects unsupported Python tools", () => {
    expect(() => parsePythonTool("conda")).toThrow(/Unsupported Python tool/);
  });
});

describe("buildPythonInstallArgs", () => {
  it("builds args for uv, pip, and poetry", () => {
    expect(buildPythonInstallArgs("uv", "requirements.txt")).toEqual({
      command: "uv",
      args: ["pip", "install", "-r", "requirements.txt"],
    });
    expect(buildPythonInstallArgs("pip", "requirements.txt")).toEqual({
      command: "python",
      args: ["-m", "pip", "install", "-r", "requirements.txt"],
    });
    expect(buildPythonInstallArgs("poetry", "pyproject.toml")).toEqual({
      command: "poetry",
      args: ["install", "--no-interaction"],
    });
  });

  it("installs pyproject manifests with uv and pip", () => {
    expect(buildPythonInstallArgs("uv", "pyproject.toml")).toEqual({
      command: "uv",
      args: ["pip", "install", "."],
    });
    expect(buildPythonInstallArgs("pip", "pyproject.toml")).toEqual({
      command: "python",
      args: ["-m", "pip", "install", "."],
    });
  });

  it("rejects Poetry when the project has no pyproject manifest", () => {
    expect(() => buildPythonInstallArgs("poetry", "requirements.txt")).toThrow(
      /Poetry requires a pyproject.toml/
    );
  });
});

describe("runPythonInstall", () => {
  it("returns a dry-run result without spawning", async () => {
    const dir = await makeTempDir();
    const res = await runPythonInstall({
      cwd: dir,
      tool: "uv",
      requirementsFile: "requirements.txt",
      dryRun: true,
    });

    expect(res).toEqual({
      tool: "uv",
      cwd: dir,
      environment: ".venv",
      command: "uv",
      args: [
        "pip",
        "install",
        "--python",
        path.join(dir, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python"),
        "-r",
        "requirements.txt",
      ],
      exitCode: 0,
      dryRun: true,
    });
  });
});