import { access } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";

export type PackageManager = "npm" | "pnpm" | "yarn";

export interface InstallOptions {
  cwd: string;
  pm: PackageManager;
  packages?: string[];
  dryRun?: boolean;
  /** When true on pnpm, runs `pnpm approve-builds` only in an interactive TTY. */
  approveBuilds?: boolean;
  /** Optional package names to pass to `pnpm approve-builds`. */
  approvePackages?: string[];
  /** Optional status callback (defaults to writing notices to stderr). */
  onStatus?: (message: string) => void;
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
    const escaped = arg.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    return `"${escaped}"`;
  }
  return arg;
}

function spawnOnce(
  command: string,
  args: string[],
  cwd: string,
  isWin: boolean,
  captureOutput = false
): Promise<{ code: number | null; error?: NodeJS.ErrnoException; output: string }> {
  return new Promise((resolve) => {
    const child = isWin
      ? spawn([quoteWinArg(command), ...args.map(quoteWinArg)].join(" "), {
          cwd,
          stdio: captureOutput ? ["ignore", "pipe", "pipe"] : "inherit",
          windowsHide: true,
          shell: true,
        })
      : spawn(command, args, {
          cwd,
          stdio: captureOutput ? ["ignore", "pipe", "pipe"] : "inherit",
          windowsHide: true,
        });

    let output = "";
    if (captureOutput) {
      child.stdout?.on("data", (chunk: Buffer) => {
        output += chunk.toString();
        process.stdout.write(chunk);
      });
      child.stderr?.on("data", (chunk: Buffer) => {
        output += chunk.toString();
        process.stderr.write(chunk);
      });
    }

    child.once("error", (err: NodeJS.ErrnoException) => {
      resolve({ code: null, error: err, output });
    });

    child.once("close", (code) => {
      resolve({ code, output });
    });
  });
}

async function execPmCommand(
  pm: PackageManager,
  args: string[],
  cwd: string,
  captureOutput = false
): Promise<{ code: number; output: string }> {
  const isWin = process.platform === "win32";
  const primaryCommand = isWin ? `${pm}.cmd` : pm;

  let outcome = await spawnOnce(primaryCommand, args, cwd, isWin, captureOutput);
  if (outcome.error?.code === "ENOENT" && primaryCommand !== pm) {
    outcome = await spawnOnce(pm, args, cwd, isWin, captureOutput);
  }

  if (outcome.error) {
    throw outcome.error;
  }

  return { code: outcome.code ?? 1, output: outcome.output };
}

function canRunInteractiveApproveBuilds(): boolean {
  if (process.env.CI === "true" || process.env.CI === "1") {
    return false;
  }
  return Boolean(process.stdin.isTTY && process.stdout.isTTY);
}

export function hasIgnoredPnpmBuildScriptsError(output: string): boolean {
  return output.includes("ERR_PNPM_IGNORED_BUILDS");
}

export async function runPnpmApproveBuilds(
  cwd: string,
  packages: string[] = [],
  onStatus: (message: string) => void = (msg) => process.stderr.write(`${msg}\n`)
): Promise<number> {
  const args = packages.length > 0 ? ["approve-builds", ...packages] : ["approve-builds"];
  onStatus(
    `pnpm install reported ignored build scripts; launching interactive \`pnpm ${args.join(" ")}\` (select with Space, confirm with Enter, or Ctrl+C to cancel)...`
  );

  const { code } = await execPmCommand("pnpm", args, cwd);

  if (code === 0) {
    onStatus("Build script approval completed; retrying pnpm install...");
  } else {
    onStatus(`pnpm approve-builds exited with code ${code} (skipping retry).`);
  }

  return code;
}

export async function runPackageInstall(opts: InstallOptions): Promise<InstallResult> {
  const packages = opts.packages ?? [];
  const args = buildInstallArgs(opts.pm, packages);
  const reportStatus = opts.onStatus ?? ((msg: string) => process.stderr.write(`${msg}\n`));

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

  let install = await execPmCommand(
    opts.pm,
    args,
    opts.cwd,
    opts.pm === "pnpm" && Boolean(opts.approveBuilds)
  );
  let exitCode = install.code;

  if (
    exitCode !== 0 &&
    opts.pm === "pnpm" &&
    opts.approveBuilds &&
    hasIgnoredPnpmBuildScriptsError(install.output)
  ) {
    if (!canRunInteractiveApproveBuilds()) {
      reportStatus(
        "Skipping interactive pnpm approve-builds (non-TTY or CI environment). Configure allowBuilds in pnpm-workspace.yaml if needed."
      );
    } else {
      const approveCode = await runPnpmApproveBuilds(
        opts.cwd,
        opts.approvePackages ?? [],
        reportStatus
      );
      if (approveCode === 0) {
        install = await execPmCommand("pnpm", args, opts.cwd, true);
        exitCode = install.code;
      }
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