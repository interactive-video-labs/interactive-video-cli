import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  DEFAULT_DB_URLS,
  buildDefaultTemplateContext,
  type BackendKind,
  type DbKind,
  type LangKind,
  type PackageManager,
  type TemplateContext,
  type WrapperKind,
} from "../../config/index";
import {
  getBackendFiles,
  getBaseFiles,
  getDbFiles,
  getFrontendFiles,
  type TemplateScaffoldContext,
} from "../../templates/index";
import { fileExists, toPosixRelative } from "../../utils/fs";
import { writeBackendPyprojectToml } from "./backendToml";
import { writeFrontendPackageJson } from "./frontendPkg";
import { assertTargetDirReady, validateProjectName } from "./guard";
import { buildFallbackBackendFile, buildFallbackWrapperFiles } from "./template-fallbacks";
import { writeFilesMap, writeFilesMapAsync } from "./writer";

export { fileExists as pathExists };

export interface ScaffoldOptions {
  projectName: string;
  frontend: WrapperKind;
  backend: BackendKind;
  pm: PackageManager;
  lang?: LangKind;
  force?: boolean;
  db?: DbKind;
  databaseUrl?: string;
  profileName?: string;
  backendUrl?: string;
}

export interface ScaffoldResult {
  targetDir: string;
  createdFiles: string[];
}

export function scaffoldProject(targetDir: string, options: ScaffoldOptions): ScaffoldResult {
  const { frontend, backend, pm, lang = "ts", force = false } = options;
  const projectName = validateProjectName(options.projectName);
  const resolvedTargetDir = assertTargetDirReady(targetDir, { force });

  const db = backend === "none" ? "none" : options.db || "sqlite";
  const databaseUrl =
    db === "none" ? "" : options.databaseUrl || DEFAULT_DB_URLS[db] || DEFAULT_DB_URLS.sqlite;

  const normalized: TemplateScaffoldContext = {
    ...buildDefaultTemplateContext({
      projectName,
      wrapper: frontend,
      backend,
      lang,
      pm,
      profileName: options.profileName,
      backendUrl: options.backendUrl,
    }),
    db,
    databaseUrl,
  };

  const createdFiles: string[] = [];
  writeFilesMap(resolvedTargetDir, getBaseFiles(normalized), createdFiles);

  const frontendDestDir = path.join(resolvedTargetDir, "frontend");
  writeFilesMap(frontendDestDir, getFrontendFiles(normalized), createdFiles);
  const frontendPkgPath = path.join(frontendDestDir, "package.json");
  writeFrontendPackageJson(frontendPkgPath, normalized, { frontend, lang, pm });
  createdFiles.push(toPosixRelative(resolvedTargetDir, frontendPkgPath));

  if (backend !== "none") {
    const backendDestDir = path.join(resolvedTargetDir, "backend");
    writeFilesMap(backendDestDir, getBackendFiles(normalized), createdFiles);
    writeFilesMap(backendDestDir, getDbFiles(normalized), createdFiles);
    const pyprojectPath = path.join(backendDestDir, "pyproject.toml");
    writeBackendPyprojectToml(pyprojectPath, normalized, { backend, db });
    createdFiles.push(toPosixRelative(resolvedTargetDir, pyprojectPath));
  }

  return { targetDir: resolvedTargetDir, createdFiles };
}

export async function materializeWrapper(dest: string, ctx: TemplateContext): Promise<string[]> {
  const lang = ctx.lang ?? "ts";
  const pm = ctx.pm ?? "pnpm";
  const normalized: TemplateScaffoldContext = {
    ...ctx,
    lang,
    pm,
    db: ctx.backend === "none" ? "none" : "sqlite",
    databaseUrl: "",
  };

  const frontendFiles = getFrontendFiles(normalized);
  if (Object.keys(frontendFiles).length > 0) {
    const written = await writeFilesMapAsync(dest, frontendFiles, { recordFromDir: dest });
    const pkgPath = path.join(dest, "package.json");
    writeFrontendPackageJson(pkgPath, normalized, { frontend: ctx.wrapper, lang, pm });
    return [...written, "package.json"];
  }

  return writeFilesMapAsync(dest, buildFallbackWrapperFiles(ctx), { recordFromDir: dest });
}

export async function materializeBackend(dest: string, ctx: TemplateContext): Promise<string[]> {
  if (ctx.backend === "none") {
    return [];
  }

  const backendDest = path.join(dest, "server");
  const normalized: TemplateScaffoldContext = {
    ...ctx,
    lang: "ts",
    db: "sqlite",
    databaseUrl: DEFAULT_DB_URLS.sqlite,
  };

  const backendFiles = getBackendFiles(normalized);
  const dbFiles = getDbFiles(normalized);
  if (Object.keys(backendFiles).length > 0 || Object.keys(dbFiles).length > 0) {
    const writtenBackend = await writeFilesMapAsync(backendDest, backendFiles, {
      recordFromDir: dest,
    });
    const writtenDb = await writeFilesMapAsync(backendDest, dbFiles, {
      recordFromDir: dest,
    });
    const pyprojectPath = path.join(backendDest, "pyproject.toml");
    writeBackendPyprojectToml(pyprojectPath, normalized, {
      backend: ctx.backend,
      db: "sqlite",
    });
    return [...writtenBackend, ...writtenDb, toPosixRelative(dest, pyprojectPath)];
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