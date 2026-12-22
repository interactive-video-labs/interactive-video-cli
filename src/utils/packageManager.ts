import { access } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";

export type PackageManager = "npm" | "pnpm" | "yarn";

export interface InstallOptions {
  cwd: string;
  pm: PackageManager;
  packages?: string[];
  dryRun?: boolean;
}

export interface InstallResult {
  pm: PackageManager;
  cwd: string;
  command: string;
  args: string[];
  exitCode: number;
  dryRun: boolean;
}

const LOCKFILES: Array<{ file: string; pm: PackageManager }> = [
  { file: "pnpm-lock.yaml", pm: "pnpm" },
  { file: "yarn.lock", pm: "yarn" },
  { file: "package-lock.json", pm: "npm" },
];

export async function detectPackageManager(cwd: string): Promise<PackageManager> {
  for (const entry of LOCKFILES) {
    try {
      await access(path.join(cwd, entry.file));
      return entry.pm;
    } catch {
      // continue checking
    }
  }

  // Default to pnpm for this workspace, or npm if preferred
  return "pnpm";
}

export function buildInstallArgs(pm: PackageManager, packages: string[] = []): string[] {
  if (packages.length === 0) {
    return ["install"];
  }

  switch (pm) {
    case "pnpm":
      return ["add", ...packages];
    case "yarn":
      return ["add", ...packages];
    case "npm":
      return ["install", ...packages];
  }
}

export async function runPackageInstall(opts: InstallOptions): Promise<InstallResult> {
  const packages = opts.packages ?? [];
  const args = buildInstallArgs(opts.pm, packages);
  const isWin = process.platform === "win32";
  const command = isWin ? `${opts.pm}.cmd` : opts.pm;

  if (opts.dryRun) {
    return {
      pm: opts.pm,
      cwd: opts.cwd,
      command: opts.pm,
      args,
      exitCode: 0,
      dryRun: true,
    };
  }

  return await new Promise<InstallResult>((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: opts.cwd,
      stdio: "inherit",
      windowsHide: true,
      shell: isWin,
    });

    child.on("error", (err) => reject(err));
    child.on("close", (code) => {
      const exitCode = code ?? 1;
      if (exitCode !== 0) {
        reject(new Error(`${opts.pm} ${args.join(" ")} exited with code ${exitCode}`));
        return;
      }
      resolve({
        pm: opts.pm,
        cwd: opts.cwd,
        command: opts.pm,
        args,
        exitCode,
        dryRun: false,
      });
    });
  });
}