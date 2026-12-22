import { access } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";

export type PackageManager = "npm" | "pnpm" | "yarn";

export interface InstallOptions {
  cwd: string;
  pm: PackageManager;
  packages?: string[];
  dryRun?: boolean;
  /** When true on pnpm, runs `pnpm approve-builds` if install exits due to ignored build scripts. */
  approveBuilds?: boolean;
}

export interface InstallResult {
  pm: PackageManager;
  cwd: string;
  command: string;
  args: string[];
  exitCode: number;
  dryRun: boolean;
}

const VALID_PACKAGE_MANAGERS = new Set<PackageManager>(["npm", "pnpm", "yarn"]);

const LOCKFILES: Array<{ file: string; pm: PackageManager }> = [
  { file: "pnpm-lock.yaml", pm: "pnpm" },
  { file: "yarn.lock", pm: "yarn" },
  { file: "package-lock.json", pm: "npm" },
];

export function parsePackageManager(value: string): PackageManager {
  const normalized = value.trim().toLowerCase();
  if (!VALID_PACKAGE_MANAGERS.has(normalized as PackageManager)) {
    throw new Error(
      `Unsupported package manager "${value}". Expected one of: npm, pnpm, yarn.`
    );
  }
  return normalized as PackageManager;
}

export async function detectPackageManager(cwd: string): Promise<PackageManager> {
  for (const entry of LOCKFILES) {
    try {
      await access(path.join(cwd, entry.file));
      return entry.pm;
    } catch {
      // continue checking
    }
  }

  return "pnpm";
}

export function buildInstallArgs(pm: PackageManager, packages: string[] = []): string[] {
  if (packages.length === 0) {
    return ["install"];
  }

  switch (pm) {
    case "pnpm":
    case "yarn":
      return ["add", ...packages];
    case "npm":
      return ["install", ...packages];
  }
}

function quoteWinArg(arg: string): string {
  if (arg.length === 0) return '""';
  if (/[\s"&()^<>|]/.test(arg)) {
    return `"${arg.replace(/"/g, '\\"')}"`;
  }
  return arg;
}

function spawnOnce(
  command: string,
  args: string[],
  cwd: string,
  isWin: boolean
): Promise<{ code: number | null; error?: NodeJS.ErrnoException }> {
  return new Promise((resolve) => {
    const child = isWin
      ? spawn([quoteWinArg(command), ...args.map(quoteWinArg)].join(" "), {
          cwd,
          stdio: "inherit",
          windowsHide: true,
          shell: true,
        })
      : spawn(command, args, {
          cwd,
          stdio: "inherit",
          windowsHide: true,
        });

    child.once("error", (err: NodeJS.ErrnoException) => {
      resolve({ code: null, error: err });
    });

    child.once("close", (code) => {
      resolve({ code });
    });
  });
}

async function execPmCommand(
  pm: PackageManager,
  args: string[],
  cwd: string
): Promise<number> {
  const isWin = process.platform === "win32";
  const primaryCommand = isWin ? `${pm}.cmd` : pm;

  let outcome = await spawnOnce(primaryCommand, args, cwd, isWin);
  if (outcome.error?.code === "ENOENT" && primaryCommand !== pm) {
    outcome = await spawnOnce(pm, args, cwd, isWin);
  }

  if (outcome.error) {
    throw outcome.error;
  }

  return outcome.code ?? 1;
}

export async function runPnpmApproveBuilds(cwd: string): Promise<number> {
  return await execPmCommand("pnpm", ["approve-builds"], cwd);
}

export async function runPackageInstall(opts: InstallOptions): Promise<InstallResult> {
  const packages = opts.packages ?? [];
  const args = buildInstallArgs(opts.pm, packages);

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

  let exitCode = await execPmCommand(opts.pm, args, opts.cwd);

  if (exitCode !== 0 && opts.pm === "pnpm" && opts.approveBuilds) {
    const approveCode = await runPnpmApproveBuilds(opts.cwd);
    if (approveCode === 0) {
      exitCode = await execPmCommand("pnpm", args, opts.cwd);
    }
  }

  if (exitCode !== 0) {
    throw new Error(`${opts.pm} ${args.join(" ")} exited with code ${exitCode}`);
  }

  return {
    pm: opts.pm,
    cwd: opts.cwd,
    command: opts.pm,
    args,
    exitCode,
    dryRun: false,
  };
}