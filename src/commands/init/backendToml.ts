import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { TemplateContext } from "./types.js";

export type BackendDbKind = "none" | "sqlite" | "postgres";

export interface BackendTomlOptions {
  projectName?: string;
  backend?: Exclude<TemplateContext["backend"], "none">;
  db?: BackendDbKind;
  pythonCoreVersion?: string;
  backendVersion?: string;
  overwrite?: boolean;
}

function escapeTomlString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

export function buildBackendPyprojectToml(
  ctx: Pick<
    TemplateContext,
    "projectName" | "backend" | "pythonCoreVersion" | "backendVersion"
  >,
  options: Omit<BackendTomlOptions, "overwrite"> = {}
): string {
  const backend = options.backend ?? (ctx.backend === "none" ? "fastapi" : ctx.backend);
  const db: BackendDbKind = options.db ?? "sqlite";
  const pkgName = escapeTomlString(options.projectName ?? ctx.projectName);
  const coreVersion = escapeTomlString(options.pythonCoreVersion ?? ctx.pythonCoreVersion);
  const backendVersion = escapeTomlString(options.backendVersion ?? ctx.backendVersion);

  const adapterPkg =
    backend === "flask"
      ? "interactive-video-labs-flask"
      : "interactive-video-labs-fastapi";

  const deps: string[] = [
    'python = ">=3.10,<4.0"',
    `interactive-video-labs-core = "${coreVersion}"`,
    `${adapterPkg} = "${backendVersion}"`,
  ];

  if (backend === "fastapi") {
    deps.push('fastapi = ">=0.110.0,<1.0.0"', 'uvicorn = { extras = ["standard"], version = ">=0.30.0,<1.0.0" }', 'pydantic = ">=2.7.0,<3.0.0"');
  } else {
    deps.push('flask = ">=3.0.0,<4.0.0"', 'gunicorn = ">=22.0.0,<24.0.0"');
  }

  if (db !== "none") {
    deps.push('sqlalchemy = { version = ">=2.0.0,<3.0.0", extras = ["asyncio"] }');
  }
  if (db === "postgres") {
    deps.push('psycopg = { extras = ["binary"], version = ">=3.2.0,<4.0.0" }');
  }

  const lines = [
    "[tool.poetry]",
    `name = "${pkgName}"`,
    'version = "0.1.0"',
    `description = "Interactive Video Labs ${backend} backend scaffolded by ivlabs"`,
    'authors = ["Interactive Video Labs"]',
    'readme = "README.md"',
    'packages = [{ include = "app" }]',
    "",
    "[tool.poetry.dependencies]",
    ...deps,
    "",
    "[tool.poetry.group.dev.dependencies]",
    'pytest = ">=8.0.0"',
    'ruff = ">=0.5.0"',
    "",
    "[build-system]",
    'requires = ["poetry-core>=1.9.0"]',
    'build-backend = "poetry.core.masonry.api"',
    "",
    "[tool.ruff]",
    "line-length = 100",
    'target-version = "py310"',
    "",
  ];

  return lines.join("\n");
}

/**
 * Writes `pyproject.toml` to `destPath` (accepts either a target file path or a directory).
 */
export function writeBackendPyprojectToml(
  destPath: string,
  ctxOrOptions: TemplateContext | (BackendTomlOptions & Partial<TemplateContext>),
  maybeOptions: BackendTomlOptions = {}
): string {
  const isContext = "backend" in ctxOrOptions && "pythonCoreVersion" in ctxOrOptions;
  const ctx: TemplateContext = isContext
    ? (ctxOrOptions as TemplateContext)
    : {
        projectName: ctxOrOptions.projectName ?? "ivlabs-backend",
        wrapper: "react",
        backend: ctxOrOptions.backend ?? "fastapi",
        corePackage: "@interactive-video-labs/core",
        coreVersion: "^0.1.0",
        pythonCoreVersion: ctxOrOptions.pythonCoreVersion ?? ">=0.3.2,<0.4.0",
        backendVersion: ctxOrOptions.backendVersion ?? ">=0.3.2,<0.4.0",
        wrapperPackage: "@interactive-video-labs/react",
        wrapperVersion: "^0.1.0",
        profileName: "local",
        backendUrl: "http://localhost:8000",
      };

  const mergedOptions: BackendTomlOptions = isContext
    ? {
        ...ctxOrOptions,
        backend: ctxOrOptions.backend === "none" ? undefined : ctxOrOptions.backend,
        ...maybeOptions,
      }
    : ctxOrOptions;

  const targetFile = destPath.endsWith("pyproject.toml")
    ? destPath
    : path.join(destPath, "pyproject.toml");

  const content = buildBackendPyprojectToml(ctx, mergedOptions);
  mkdirSync(path.dirname(targetFile), { recursive: true });
  writeFileSync(targetFile, content, {
    encoding: "utf8",
    flag: mergedOptions.overwrite === false ? "wx" : "w",
  });

  return targetFile;
}