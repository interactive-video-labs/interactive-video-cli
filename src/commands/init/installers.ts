import path from "node:path";
import type { BackendKind } from "../../config/ivlabsConfig";
import {
  detectPackageManager,
  runPackageInstall,
  type InstallResult,
  type PackageManager,
} from "../../utils/packageManager";
import {
  runPythonInstall,
  type PythonInstallResult,
  type PythonTool,
} from "../../utils/pythonInstaller";
import { fileExists } from "../../utils/fs";
import type { InitOptions } from "./types";

export interface PythonManifestMatch {
  cwd: string;
  file: string;
  toolHint: PythonTool;
}

export async function findFrontendPackageJson(dest: string): Promise<string | null> {
  const candidates = [path.join(dest, "frontend", "package.json"), path.join(dest, "package.json")];
  for (const candidate of candidates) {
    if (await fileExists(candidate)) {
      return candidate;
    }
  }
  return null;
}

export async function findPythonManifest(dest: string): Promise<PythonManifestMatch | null> {
  const searchDirs = [
    path.join(dest, "backend"),
    path.join(dest, "server"),
    dest,
  ];
  const candidates: Array<{ file: string; toolHint: PythonTool }> = [
    { file: "pyproject.toml", toolHint: "pip" },
    { file: "requirements.txt", toolHint: "pip" },
  ];

  for (const dir of searchDirs) {
    for (const candidate of candidates) {
      if (await fileExists(path.join(dir, candidate.file))) {
        return { cwd: dir, ...candidate };
      }
    }
  }

  return null;
}

export interface RunInitInstallersParams {
  dest: string;
  backend: BackendKind;
  shouldInstall: boolean;
  shouldInstallPython: boolean;
  pm: PackageManager | undefined;
  pyTool: PythonTool | undefined;
  isInteractive: boolean;
  opts: InitOptions;
}

export interface RunInitInstallersResult {
  installResult?: InstallResult;
  pythonInstallResult: PythonInstallResult | null;
}

export async function runInitInstallers(
  params: RunInitInstallersParams
): Promise<RunInitInstallersResult> {
  const {
    dest,
    backend,
    shouldInstall,
    shouldInstallPython,
    pm,
    pyTool,
    isInteractive,
    opts,
  } = params;

  let installResult: InstallResult | undefined;
  if (shouldInstall) {
    const pkgJsonPath = await findFrontendPackageJson(dest);
    if (pkgJsonPath) {
      const frontendCwd = path.dirname(pkgJsonPath);
      const resolvedPm = pm ?? (await detectPackageManager(frontendCwd));
      installResult = await runPackageInstall({
        cwd: frontendCwd,
        pm: resolvedPm,
        dryRun: Boolean(opts.dryRunInstall),
        approveBuilds: isInteractive && !opts.dryRunInstall,
        onStatus: opts.json ? () => {} : (msg) => process.stderr.write(`${msg}\n`),
      });
    } else if (!opts.json) {
      process.stderr.write(
        `Skipping Node install: no package.json found in ${path.join(dest, "frontend")} or ${dest}.\n`
      );
    }
  }

  let pythonInstallResult: PythonInstallResult | null = null;
  if (shouldInstallPython && backend !== "none") {
    const manifest = await findPythonManifest(dest);
    if (!manifest) {
      if (!opts.json) {
        process.stderr.write(
          `Skipping Python install: no pyproject.toml or requirements.txt found in ${path.join(dest, "backend")}, ${path.join(dest, "server")}, or ${dest}.\n`
        );
      }
    } else {
      const resolvedTool: PythonTool = pyTool ?? manifest.toolHint;
      pythonInstallResult = await runPythonInstall({
        cwd: manifest.cwd,
        tool: resolvedTool,
        requirementsFile: manifest.file,
        dryRun: Boolean(opts.dryRunInstall),
      });
    }
  }

  return { installResult, pythonInstallResult };
}