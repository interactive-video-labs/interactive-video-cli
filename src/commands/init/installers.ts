import path from "node:path";
import type { BackendKind } from "../../config/ivlabsConfig.js";
import {
  detectPackageManager,
  runPackageInstall,
  type InstallResult,
  type PackageManager,
} from "../../utils/packageManager.js";
import {
  runPythonInstall,
  type PythonInstallResult,
  type PythonTool,
} from "../../utils/pythonInstaller.js";
import { pathExists } from "./templates.js";
import type { InitOptions } from "./types.js";

export async function findPythonManifest(
  dest: string
): Promise<{ cwd: string; file: string; toolHint: PythonTool } | null> {
  const searchDirs = [path.join(dest, "server"), dest];
  const candidates: Array<{ file: string; toolHint: PythonTool }> = [
    { file: "pyproject.toml", toolHint: "poetry" },
    { file: "requirements.txt", toolHint: "pip" },
  ];

  for (const dir of searchDirs) {
    for (const candidate of candidates) {
      if (await pathExists(path.join(dir, candidate.file))) {
        return { cwd: dir, ...candidate };
      }
    }
  }

  return null;
}

export async function runInitInstallers(params: {
  dest: string;
  backend: BackendKind;
  shouldInstall: boolean;
  pm: PackageManager | undefined;
  isInteractive: boolean;
  opts: InitOptions;
}): Promise<{
  installResult?: InstallResult;
  pythonInstallResult: PythonInstallResult | null;
}> {
  const { dest, backend, shouldInstall, pm, isInteractive, opts } = params;

  let installResult: InstallResult | undefined;
  if (shouldInstall && (await pathExists(path.join(dest, "package.json")))) {
    const resolvedPm = pm ?? (await detectPackageManager(dest));
    installResult = await runPackageInstall({
      cwd: dest,
      pm: resolvedPm,
      dryRun: Boolean(opts.dryRunInstall),
      approveBuilds: isInteractive && !opts.dryRunInstall,
    });
  }

  let pythonInstallResult: PythonInstallResult | null = null;
  const shouldInstallPython = Boolean(opts.pythonInstall) && backend !== "none";
  if (shouldInstallPython) {
    const manifest = await findPythonManifest(dest);
    if (!manifest) {
      if (!opts.json) {
        process.stderr.write(
          `Skipping Python install: no requirements.txt or pyproject.toml found in ${dest} or ${path.join(dest, "server")}.\n`
        );
      }
    } else {
      const resolvedTool: PythonTool = opts.pyTool ?? manifest.toolHint;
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