import { stdout } from "node:process";

const INNER_WIDTH = 50;
const OUTER_WIDTH = INNER_WIDTH + 7; 

const boxLine = (content: string) => `  ║  │${content.padEnd(INNER_WIDTH, " ")}│   ║`;

export const MODEL_LOGO = [
  `  ╔${"═".repeat(OUTER_WIDTH)}╗`,
  `  ║  ┌${"─".repeat(INNER_WIDTH)}┐   ║`,
  boxLine("   ██╗ ██╗   ██╗ ██╗      █████╗ ██████╗ ███████╗"),
  boxLine("   ██║ ██║   ██║ ██║     ██╔══██╗██╔══██╗██╔════╝"),
  boxLine("   ██║ ██║   ██║ ██║     ███████║██████╔╝███████╗"),
  boxLine("   ██║ ╚██╗ ██╔╝ ██║     ██╔══██║██╔══██╗╚════██║"),
  boxLine("   ██║  ╚████╔╝  ███████╗██║  ██║██████╔╝███████║"),
  boxLine("   ╚═╝   ╚═══╝   ╚══════╝╚═╝  ╚═╝╚═════╝ ╚══════╝"),
  boxLine(""),
  boxLine("        ──●─────────▶ [ ▶ BRANCH ] ────●──"),
  `  ║  └${"─".repeat(INNER_WIDTH)}┘   ║`,
  `  ╚${"═".repeat(OUTER_WIDTH)}╝`,
  "       INTERACTIVE VIDEO LABS  •  CLI •",
].join("\n");

const ANSI = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  cyan: "\x1b[36m",
  gray: "\x1b[90m",
} as const;

export interface BannerOptions {
  version?: string;
  color?: boolean;
  stream?: NodeJS.WriteStream;
}

export function supportsAnsiColor(stream: NodeJS.WriteStream = stdout): boolean {
  if (process.env.NO_COLOR !== undefined || process.env.TERM === "dumb") {
    return false;
  }
  if (process.env.FORCE_COLOR === "0") {
    return false;
  }
  return Boolean(stream.isTTY);
}

export function renderBanner(options: BannerOptions = {}): string {
  const stream = options.stream ?? stdout;
  const useColor = options.color ?? supportsAnsiColor(stream);
  const paint = (code: string, text: string) =>
    useColor ? `${code}${text}${ANSI.reset}` : text;

  const lines = MODEL_LOGO.split("\n").map((line) => {
    if (line.includes("INTERACTIVE VIDEO LABS")) {
      const version = options.version ? `  ${paint(ANSI.gray, `v${options.version}`)}` : "";
      return `${paint(ANSI.bold, line)}${version}`;
    }
    if (line.includes("BRANCH")) {
      return paint(ANSI.bold + ANSI.cyan, line);
    }
    return paint(ANSI.cyan, line);
  });

  return lines.join("\n");
}

export function printBanner(options: BannerOptions = {}): void {
  const stream = options.stream ?? stdout;
  stream.write(`${renderBanner({ ...options, stream })}\n\n`);
}