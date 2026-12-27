import { access, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildFallbackBackendFile, buildFallbackWrapperFiles } from "./template-fallbacks";
import type { TemplateContext } from "./types";
import { existsSync } from "node:fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
function resolveTemplatesRoot(): string {
  const candidates = [
    path.resolve(__dirname, "../templates"),
    path.resolve(__dirname, "../../templates"),
    path.resolve(__dirname, "../../../templates"),
  ];

  for (const candidate of candidates) {
    if (existsSync(path.join(candidate, "wrappers")) || existsSync(path.join(candidate, "backends"))) {
      return candidate;
    }
  }

  return candidates[0];
}

const TEMPLATES_ROOT = resolveTemplatesRoot();
export async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function interpolateTemplate(content: string, ctx: TemplateContext): string {
  return content
    .replaceAll("{{projectName}}", ctx.projectName)
    .replaceAll("{{wrapper}}", ctx.wrapper)
    .replaceAll("{{backend}}", ctx.backend)
    .replaceAll("{{corePackage}}", ctx.corePackage)
    .replaceAll("{{coreVersion}}", ctx.coreVersion)
    .replaceAll("{{pythonCoreVersion}}", ctx.pythonCoreVersion)
    .replaceAll("{{backendVersion}}", ctx.backendVersion)
    .replaceAll("{{wrapperPackage}}", ctx.wrapperPackage)
    .replaceAll("{{wrapperVersion}}", ctx.wrapperVersion)
    .replaceAll("{{profileName}}", ctx.profileName)
    .replaceAll("{{backendUrl}}", ctx.backendUrl)
    .replaceAll("{{apiBaseUrl}}", ctx.backendUrl);
}

function resolveOutputFileName(entryName: string): string {
  const stripped = entryName.endsWith(".tmpl") ? entryName.slice(0, -5) : entryName;
  return stripped === "gitignore" ? ".gitignore" : stripped;
}

async function copyTemplateTree(
  srcDir: string,
  destDir: string,
  ctx: TemplateContext,
  relPrefix = ""
): Promise<string[]> {
  if (!(await pathExists(srcDir))) {
    return [];
  }

  const entries = await readdir(srcDir, { withFileTypes: true });
  const written: string[] = [];

  for (const entry of entries) {
    if (entry.name === "template.json") {
      continue;
    }

    const srcPath = path.join(srcDir, entry.name);
    const outName = resolveOutputFileName(entry.name);
    const relPath = relPrefix ? `${relPrefix}/${outName}` : outName;
    const destPath = path.join(destDir, outName);

    if (entry.isDirectory()) {
      await mkdir(destPath, { recursive: true });
      const nested = await copyTemplateTree(srcPath, destPath, ctx, relPath);
      written.push(...nested);
      continue;
    }

    if (!entry.isFile()) {
      continue;
    }

    const raw = await readFile(srcPath, "utf8");
    if (!raw.trim()) {
      continue;
    }

    await mkdir(path.dirname(destPath), { recursive: true });
    await writeFile(destPath, interpolateTemplate(raw, ctx), "utf8");
    written.push(relPath);
  }

  return written;
}

async function writeFileMap(dest: string, files: Record<string, string>): Promise<string[]> {
  const written: string[] = [];
  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = path.join(dest, relPath);
    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, content, "utf8");
    written.push(relPath);
  }
  return written;
}

export async function materializeWrapper(dest: string, ctx: TemplateContext): Promise<string[]> {
  const wrapperTemplateDir = path.join(TEMPLATES_ROOT, "wrappers", ctx.wrapper);
  const copied = await copyTemplateTree(wrapperTemplateDir, dest, ctx);
  if (copied.length > 0) {
    return copied;
  }

  return writeFileMap(dest, buildFallbackWrapperFiles(ctx));
}

export async function materializeBackend(dest: string, ctx: TemplateContext): Promise<string[]> {
  if (ctx.backend === "none") {
    return [];
  }

  const backendDest = path.join(dest, "server");
  const backendTemplateDir = path.join(TEMPLATES_ROOT, "backends", ctx.backend);
  const copied = await copyTemplateTree(backendTemplateDir, backendDest, ctx, "server");
  if (copied.length > 0) {
    return copied;
  }

  const fallback = buildFallbackBackendFile(ctx);
  if (!fallback) {
    return [];
  }

  const fullPath = path.join(dest, fallback.relPath);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, fallback.content, "utf8");
  return [fallback.relPath];
}