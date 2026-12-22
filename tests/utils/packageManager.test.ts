import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildInstallArgs,
  detectPackageManager,
  hasIgnoredPnpmBuildScriptsError,
  parsePackageManager,
  runPackageInstall,
} from "../../src/utils/packageManager.js";


const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "ivlabs-pm-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true }))
  );
});

describe("parsePackageManager", () => {
  it("normalizes valid package manager names", () => {
    expect(parsePackageManager("pnpm")).toBe("pnpm");
    expect(parsePackageManager(" NPM ")).toBe("npm");
    expect(parsePackageManager("Yarn")).toBe("yarn");
  });

  it("rejects unsupported package managers", () => {
    expect(() => parsePackageManager("bun")).toThrow(/Unsupported package manager/);
  });
});

describe("detectPackageManager", () => {
  it("defaults to pnpm when no lockfile exists", async () => {
    const dir = await makeTempDir();
    await expect(detectPackageManager(dir)).resolves.toBe("pnpm");
  });

  it("detects pnpm-lock.yaml before other lockfiles", async () => {
    const dir = await makeTempDir();
    await writeFile(path.join(dir, "pnpm-lock.yaml"), "");
    await writeFile(path.join(dir, "package-lock.json"), "{}");
    await expect(detectPackageManager(dir)).resolves.toBe("pnpm");
  });

  it("detects yarn.lock and package-lock.json", async () => {
    const yarnDir = await makeTempDir();
    await writeFile(path.join(yarnDir, "yarn.lock"), "");
    await expect(detectPackageManager(yarnDir)).resolves.toBe("yarn");

    const npmDir = await makeTempDir();
    await writeFile(path.join(npmDir, "package-lock.json"), "{}");
    await expect(detectPackageManager(npmDir)).resolves.toBe("npm");
  });
});

describe("buildInstallArgs", () => {
  it("returns install for empty package lists", () => {
    expect(buildInstallArgs("pnpm")).toEqual(["install"]);
    expect(buildInstallArgs("npm", [])).toEqual(["install"]);
    expect(buildInstallArgs("yarn", [])).toEqual(["install"]);
  });

  it("uses add for pnpm/yarn and install for npm when packages are given", () => {
    expect(buildInstallArgs("pnpm", ["zod"])).toEqual(["add", "zod"]);
    expect(buildInstallArgs("yarn", ["zod"])).toEqual(["add", "zod"]);
    expect(buildInstallArgs("npm", ["zod"])).toEqual(["install", "zod"]);
  });
});

describe("hasIgnoredPnpmBuildScriptsError", () => {
  it("recognizes pnpm's ignored build scripts failure", () => {
    expect(
      hasIgnoredPnpmBuildScriptsError(
        "ERR_PNPM_IGNORED_BUILDS Ignored build scripts: esbuild"
      )
    ).toBe(true);
  });

  it("does not mistake unrelated pnpm failures for ignored build scripts", () => {
    expect(hasIgnoredPnpmBuildScriptsError("ERR_PNPM_FETCH_500")).toBe(false);
  });
});

describe("runPackageInstall", () => {
  it("returns a dry-run result without spawning", async () => {
    const dir = await makeTempDir();
    const res = await runPackageInstall({
      cwd: dir,
      pm: "pnpm",
      dryRun: true,
    });

    expect(res).toEqual({
      pm: "pnpm",
      cwd: dir,
      command: "pnpm",
      args: ["install"],
      exitCode: 0,
      dryRun: true,
    });
  });
});

const VALID_PYTHON_TOOLS = new Set<PythonTool>(["uv", "pip", "poetry"]);

export function parsePythonTool(value: string): PythonTool {
  const normalized = value.trim().toLowerCase();
  if (!VALID_PYTHON_TOOLS.has(normalized as PythonTool)) {
    throw new Error(
      `Unsupported Python tool "${value}". Expected one of: uv, pip, poetry.`
    );
  }
  return normalized as PythonTool;
}