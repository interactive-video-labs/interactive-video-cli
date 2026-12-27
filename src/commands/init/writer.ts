import { mkdirSync, writeFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export type FileMap = Record<string, string>;

export interface WriteFilesOptions {
  /** Base directory used to compute relative paths pushed into `createdFiles`. Defaults to `process.cwd()`. */
  recordFromDir?: string;
  /** Skip writing existing files when `false`. Defaults to `true`. */
  overwrite?: boolean;
  /** Return paths without touching disk. Defaults to `false`. */
  dryRun?: boolean;
}

function toPosixRelative(fromDir: string, fullPath: string): string {
  return path.relative(fromDir, fullPath).split(path.sep).join("/");
}

/**
 * Synchronous file-map writer for `scaffoldProject` and template builders.
 */
export function writeFilesMap(
  destDir: string,
  files: FileMap,
  createdFiles: string[] = [],
  options: WriteFilesOptions = {}
): string[] {
  const { recordFromDir = process.cwd(), overwrite = true, dryRun = false } = options;
  const written: string[] = [];

  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = path.resolve(destDir, relPath);
    const recordedPath = toPosixRelative(recordFromDir, fullPath);

    if (!dryRun) {
      mkdirSync(path.dirname(fullPath), { recursive: true });
      writeFileSync(fullPath, content, {
        encoding: "utf8",
        flag: overwrite ? "w" : "wx",
      });
    }

    written.push(recordedPath);
    createdFiles.push(recordedPath);
  }

  return written;
}

/**
 * Async file-map writer for `materializeWrapper` / `materializeBackend` and init artifacts.
 */
export async function writeFilesMapAsync(
  destDir: string,
  files: FileMap,
  options: WriteFilesOptions = {}
): Promise<string[]> {
  const { recordFromDir = destDir, overwrite = true, dryRun = false } = options;
  const written: string[] = [];

  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = path.resolve(destDir, relPath);
    const recordedPath = toPosixRelative(recordFromDir, fullPath);

    if (!dryRun) {
      await mkdir(path.dirname(fullPath), { recursive: true });
      await writeFile(fullPath, content, {
        encoding: "utf8",
        flag: overwrite ? "w" : "wx",
      });
    }

    written.push(recordedPath);
  }

  return written;
}