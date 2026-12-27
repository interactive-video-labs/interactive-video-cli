import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_DB_URLS } from "../../config/choices";
import {
  DEFAULT_IVLABS_CONFIG,
  type BackendKind,
  type WrapperKind,
} from "../../config/ivlabsConfig";
import {
  getBackendFiles,
  getBaseFiles,
  getDbFiles,
  getFrontendFiles,
  type TemplateScaffoldContext,
} from "../../templates/index";
import { writeBackendPyprojectToml } from "./backendToml";
import { writeFrontendPackageJson } from "./frontendPkg";
import { assertTargetDirReady, validateProjectName } from "./guard";
import { buildFallbackBackendFile, buildFallbackWrapperFiles } from "./template-fallbacks";
import { WRAPPER_PACKAGES, type TemplateContext } from "./types";
import { writeFilesMap, writeFilesMapAsync } from "./writer";

export async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

export interface ScaffoldOptions {
  projectName: string;
  frontend: WrapperKind;
  backend: BackendKind;
  pm: "pnpm" | "npm" | "yarn";
  lang?: "ts" | "js";
  force?: boolean;
  db?: "none" | "sqlite" | "postgres";
  databaseUrl?: string;
  profileName?: string;
  backendUrl?: string;
}

export interface ScaffoldResult {
  targetDir: string;
  createdFiles: string[];
}

function toPosixRel(fromDir: string, fullPath: string): string {
  return path.relative(fromDir, fullPath).split(path.sep).join("/");
}

export function scaffoldProject(targetDir: string, options: ScaffoldOptions): ScaffoldResult {
  const { frontend, backend, pm, lang = "ts", force = false } = options;
  const projectName = validateProjectName(options.projectName);
  const resolvedTargetDir = assertTargetDirReady(targetDir, { force });

  const db = backend === "none" ? "none" : options.db || "sqlite";
  const databaseUrl =
    db === "none" ? "" : options.databaseUrl || DEFAULT_DB_URLS[db] || DEFAULT_DB_URLS.sqlite;

  const normalized: TemplateScaffoldContext = {
    projectName,
    wrapper: frontend,
    backend,
    corePackage: DEFAULT_IVLABS_CONFIG.corePackage,
    coreVersion: "^0.1.0",
    pythonCoreVersion: ">=0.3.2,<0.4.0",
    backendVersion: backend === "flask" ? ">=0.1.3,<0.2.0" : ">=0.3.2,<0.4.0",
    wrapperPackage: WRAPPER_PACKAGES[frontend],
    wrapperVersion: "^0.1.0",
    profileName: options.profileName ?? "local",
    backendUrl: options.backendUrl ?? "http://localhost:8000",
    lang,
    pm,
    db,
    databaseUrl,
  };

  const createdFiles: string[] = [];
  writeFilesMap(resolvedTargetDir, getBaseFiles(normalized), createdFiles);

  const frontendDestDir = path.join(resolvedTargetDir, "frontend");
  writeFilesMap(frontendDestDir, getFrontendFiles(normalized), createdFiles);
  const frontendPkgPath = path.join(frontendDestDir, "package.json");
  writeFrontendPackageJson(frontendPkgPath, normalized, { frontend, lang, pm });
  createdFiles.push(toPosixRel(resolvedTargetDir, frontendPkgPath));

  if (backend !== "none") {
    const backendDestDir = path.join(resolvedTargetDir, "backend");
    writeFilesMap(backendDestDir, getBackendFiles(normalized), createdFiles);
    writeFilesMap(backendDestDir, getDbFiles(normalized), createdFiles);
    const pyprojectPath = path.join(backendDestDir, "pyproject.toml");
    writeBackendPyprojectToml(pyprojectPath, normalized, { backend, db });
    createdFiles.push(toPosixRel(resolvedTargetDir, pyprojectPath));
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
    return [...writtenBackend, ...writtenDb, toPosixRel(dest, pyprojectPath)];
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