import { access, readFile } from "node:fs/promises";
import path from "node:path";

export async function fileExists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

export async function readJsonSafe(
  targetPath: string
): Promise<Record<string, unknown> | null> {
  try {
    const raw = await readFile(targetPath, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function parseMajorVersion(versionText: string): number | null {
  const match = versionText.trim().match(/^v?(\d+)/);
  return match ? Number(match[1]) : null;
}

export function toPosixRelative(fromDir: string, fullPath: string): string {
  return path.relative(fromDir, fullPath).split(path.sep).join("/");
}
