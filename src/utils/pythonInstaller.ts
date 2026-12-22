import { spawn } from "node:child_process";

export type PythonTool = "uv" | "pip" | "poetry";

export interface PythonInstallOptions {
  cwd: string;
  tool?: PythonTool;
  requirementsFile?: string;
  dryRun?: boolean;
}

export interface PythonInstallResult {
  tool: PythonTool;
  cwd: string;
  command: string;
  args: string[];
  exitCode: number;
  dryRun: boolean;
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

export function buildPythonInstallArgs(
  tool: PythonTool,
  requirementsFile = "requirements.txt"
): { command: string; args: string[] } {
  switch (tool) {
    case "uv":
      if (requirementsFile === "pyproject.toml") {
        return { command: "uv", args: ["pip", "install", "."] };
      }
      return { command: "uv", args: ["pip", "install", "-r", requirementsFile] };
    case "poetry":
      if (requirementsFile !== "pyproject.toml") {
        throw new Error("Poetry requires a pyproject.toml manifest.");
      }
      return { command: "poetry", args: ["install", "--no-interaction"] };
    case "pip":
      if (requirementsFile === "pyproject.toml") {
        return { command: "python", args: ["-m", "pip", "install", "."] };
      }
      return { command: "python", args: ["-m", "pip", "install", "-r", requirementsFile] };
  }
}

export async function runPythonInstall(
  opts: PythonInstallOptions
): Promise<PythonInstallResult> {
  const tool: PythonTool = opts.tool ?? "pip";
  const reqFile = opts.requirementsFile ?? "requirements.txt";
  const { command, args } = buildPythonInstallArgs(tool, reqFile);
  const isWin = process.platform === "win32";

  if (opts.dryRun) {
    return {
      tool,
      cwd: opts.cwd,
      command,
      args,
      exitCode: 0,
      dryRun: true,
    };
  }

  const primary = isWin && tool !== "pip" ? `${command}.cmd` : command;
  let outcome = await spawnOnce(primary, args, opts.cwd, isWin);

  if (outcome.error?.code === "ENOENT" && primary !== command) {
    outcome = await spawnOnce(command, args, opts.cwd, isWin);
  }

  if (outcome.error) {
    throw outcome.error;
  }

  const exitCode = outcome.code ?? 1;
  if (exitCode !== 0) {
    throw new Error(`${command} ${args.join(" ")} exited with code ${exitCode}`);
  }

  return {
    tool,
    cwd: opts.cwd,
    command,
    args,
    exitCode,
    dryRun: false,
  };
}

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