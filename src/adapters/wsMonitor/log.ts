import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import type { LiveSyncEnvelope } from "./types.js";

export function resolveLogPath(outLogPath?: string): string | null {
  return outLogPath ? path.resolve(process.cwd(), outLogPath) : null;
}

export async function appendEnvelopeLog(
  resolvedLogPath: string,
  envelope: LiveSyncEnvelope
): Promise<void> {
  await mkdir(path.dirname(resolvedLogPath), { recursive: true });
  await appendFile(resolvedLogPath, `${JSON.stringify(envelope)}\n`, "utf8");
}