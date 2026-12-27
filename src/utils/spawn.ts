import { spawn } from "node:child_process";

export interface SpawnOnceOptions {
  cwd: string;
  isWin: boolean;
  captureOutput?: boolean;
  env?: NodeJS.ProcessEnv;
}

export interface SpawnOnceResult {
  code: number | null;
  error?: NodeJS.ErrnoException;
  output: string;
}

export function quoteWinArg(arg: string): string {
  if (arg.length === 0) return '""';
  if (/[\s"&()^<>|]/.test(arg)) {
    const escaped = arg.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    return `"${escaped}"`;
  }
  return arg;
}

export function spawnOnce(
  command: string,
  args: string[],
  options: SpawnOnceOptions
): Promise<SpawnOnceResult> {
  const { cwd, isWin, captureOutput = false, env } = options;

  return new Promise((resolve) => {
    const child = isWin
      ? spawn([quoteWinArg(command), ...args.map(quoteWinArg)].join(" "), {
          cwd,
          stdio: captureOutput ? ["ignore", "pipe", "pipe"] : "inherit",
          windowsHide: true,
          shell: true,
          ...(env ? { env } : {}),
        })
      : spawn(command, args, {
          cwd,
          stdio: captureOutput ? ["ignore", "pipe", "pipe"] : "inherit",
          windowsHide: true,
          ...(env ? { env } : {}),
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
