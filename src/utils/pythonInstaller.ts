import { access } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";

export type PythonTool = "uv" | "pip" | "poetry";

export interface PythonInstallOptions {
  cwd: string;
  tool?: PythonTool;
  requirementsFile?: string;
  dryRun?: boolean;
  useVenv?: boolean;
}

export interface PythonInstallResult {
  tool: PythonTool;
  cwd: string;
  environment: string;
  command: string;
  args: string[];
  exitCode: number;
  dryRun: boolean;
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
  env?: NodeJS.ProcessEnv
): Promise<{ code: number | null; error?: NodeJS.ErrnoException }> {
  return new Promise((resolve) => {
    const child = isWin
      ? spawn([quoteWinArg(command), ...args.map(quoteWinArg)].join(" "), {
          cwd,
          stdio: "inherit",
          windowsHide: true,
          shell: true,
          env,
        })
      : spawn(command, args, {
          cwd,
          stdio: "inherit",
          windowsHide: true,
          env,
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
  const isWin = process.platform === "win32";
  const useVenv = opts.useVenv !== false;
  const venvDir = path.join(opts.cwd, ".venv");
  const venvPython = path.join(
    venvDir,
    isWin ? "Scripts/python.exe" : "bin/python"
  );
  const venvBin = path.dirname(venvPython);
  const environment = useVenv ? ".venv" : "current Python environment";

  let { command, args } = buildPythonInstallArgs(tool, reqFile);
  let executable = command;
  let installEnv: NodeJS.ProcessEnv | undefined;

  if (useVenv) {
    if (tool === "pip") {
      executable = venvPython;
    } else if (tool === "uv") {
      args = ["pip", "install", "--python", venvPython, ...args.slice(2)];
    } else {
      installEnv = {
        ...process.env,
        VIRTUAL_ENV: venvDir,
        PATH: `${venvBin}${path.delimiter}${process.env.PATH ?? ""}`,
      };
    }

    command = tool === "pip" ? path.relative(opts.cwd, venvPython) : command;
  }

  if (opts.dryRun) {
    return {
      tool,
      cwd: opts.cwd,
      environment,
      command,
      args,
      exitCode: 0,
      dryRun: true,
    };
  }

  if (useVenv) {
    let venvExists = true;
    try {
      await access(venvPython);
    } catch {
      venvExists = false;
    }

    if (!venvExists) {
      let venvDirExists = true;
      try {
        await access(venvDir);
      } catch {
        venvDirExists = false;
      }

      if (venvDirExists) {
        throw new Error(
          `Python virtual environment at ${venvDir} exists but has no interpreter. Remove it or repair it before installing dependencies.`
        );
      }

      const createVenv = await spawnOnce(
        "python",
        ["-m", "venv", venvDir],
        opts.cwd,
        isWin
      );
      if (createVenv.error) {
        throw createVenv.error;
      }
      if (createVenv.code !== 0) {
        throw new Error(`python -m venv ${venvDir} exited with code ${createVenv.code}`);
      }
    }
  }

  const outcome = await spawnOnce(executable, args, opts.cwd, isWin, installEnv);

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
    environment,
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