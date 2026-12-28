import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  buildDefaultTemplateContext,
  type BackendKind,
  type LangKind,
  type PackageManager,
  type TemplateContext,
  type WrapperKind,
} from "../../config/index";

export type FrontendLang = LangKind;
export type { BackendKind, PackageManager, WrapperKind };

export interface FrontendPkgOptions {
  projectName?: string;
  frontend?: WrapperKind;
  backend?: BackendKind;
  lang?: FrontendLang;
  pm?: PackageManager;
  corePackage?: string;
  coreVersion?: string;
  wrapperPackage?: string;
  wrapperVersion?: string;
  overwrite?: boolean;
}

export type FrontendPackageContext = Pick<
  TemplateContext,
  | "projectName"
  | "wrapper"
  | "backend"
  | "corePackage"
  | "coreVersion"
  | "wrapperPackage"
  | "wrapperVersion"
>;

function setIfPresent(
  target: Record<string, string>,
  pkgName: string | undefined,
  version: string | undefined
): void {
  if (pkgName && version) {
    target[pkgName] = version;
  }
}

export function buildFrontendPackageJson(
  ctx: FrontendPackageContext,
  options: Omit<FrontendPkgOptions, "overwrite"> = {}
): Record<string, unknown> {
  const name = options.projectName ?? ctx.projectName;
  const wrapper = options.frontend ?? ctx.wrapper;
  const backend = options.backend ?? ctx.backend;
  const lang: FrontendLang = options.lang ?? "ts";

  const corePackage = options.corePackage ?? ctx.corePackage;
  const coreVersion = options.coreVersion ?? ctx.coreVersion;
  const wrapperPackage = options.wrapperPackage ?? ctx.wrapperPackage;
  const wrapperVersion = options.wrapperVersion ?? ctx.wrapperVersion;

  const dependencies: Record<string, string> = {};
  setIfPresent(dependencies, corePackage, coreVersion);
  setIfPresent(dependencies, wrapperPackage, wrapperVersion);

  const devDependencies: Record<string, string> = {
    vite: "^8.4.6",
  };

  const scripts: Record<string, string> = {
    "dev:web": "vite",
    build: "vite build",
    preview: "vite preview",
  };

  switch (backend) {
    case "fastapi":
      scripts["dev:api"] = "cd server && uvicorn app.main:app --reload";
      break;
    case "flask":
      scripts["dev:api"] = "cd server && flask --app app run --debug";
      break;
    case "none":
    default:
      break;
  }

  switch (wrapper) {
    case "react": {
      dependencies.react = "^18.2.0";
      dependencies["react-dom"] = "^18.2.0";
      devDependencies["@vitejs/plugin-react"] = "^4.3.0";
      if (lang === "ts") {
        devDependencies.typescript = "^5.6.0";
        devDependencies["@types/react"] = "^18.3.0";
        devDependencies["@types/react-dom"] = "^18.3.0";
        scripts.typecheck = "tsc --noEmit";
      }
      break;
    }

    case "vue": {
      dependencies.vue = "^3.4.0";
      devDependencies["@vitejs/plugin-vue"] = "^5.1.0";
      if (lang === "ts") {
        devDependencies.typescript = "^5.6.0";
        devDependencies["vue-tsc"] = "^2.1.0";
        scripts.typecheck = "vue-tsc --noEmit";
      }
      break;
    }

    case "svelte": {
      dependencies.svelte = "^4.2.0";
      devDependencies["@sveltejs/vite-plugin-svelte"] = "^3.1.0";
      if (lang === "ts") {
        devDependencies.typescript = "^5.6.0";
        devDependencies["svelte-check"] = "^3.9.0";
        scripts.typecheck = "svelte-check --tsconfig ./tsconfig.json";
      }
      break;
    }

    case "angular": {
      dependencies["@angular/core"] = "^18.2.0";
      dependencies["@angular/platform-browser"] = "^18.2.0";
      delete devDependencies.vite;
      delete scripts["dev:web"];
      scripts.dev = "ng serve";
      scripts.build = "ng build";
      scripts.preview = "ng serve";
      if (lang === "ts") {
        devDependencies.typescript = "^5.6.0";
        scripts.typecheck = "tsc --noEmit";
      }
      break;
    }
  }

  return {
    name,
    private: true,
    type: "module",
    scripts,
    dependencies,
    devDependencies,
  };
}

function isTemplateContext(
  value: TemplateContext | (FrontendPkgOptions & Partial<TemplateContext>)
): value is TemplateContext {
  return "wrapper" in value && "wrapperPackage" in value;
}

function resolvePackageJsonPath(destPath: string): string {
  return path.basename(destPath) === "package.json"
    ? destPath
    : path.join(destPath, "package.json");
}

/**
 * Writes `package.json` to `destPath` (accepts either a target file path or a directory).
 */
export function writeFrontendPackageJson(
  destPath: string,
  ctxOrOptions: TemplateContext | (FrontendPkgOptions & Partial<TemplateContext>),
  maybeOptions: FrontendPkgOptions = {}
): string {
  const fromContext = isTemplateContext(ctxOrOptions);

  const ctx: TemplateContext = fromContext
    ? ctxOrOptions
    : buildDefaultTemplateContext({
        projectName: ctxOrOptions.projectName ?? "ivlabs-app",
        wrapper: ctxOrOptions.frontend ?? "react",
        backend: ctxOrOptions.backend ?? "none",
        corePackage: ctxOrOptions.corePackage,
        coreVersion: ctxOrOptions.coreVersion,
        wrapperPackage: ctxOrOptions.wrapperPackage,
        wrapperVersion: ctxOrOptions.wrapperVersion,
      });

  const mergedOptions: FrontendPkgOptions = fromContext
    ? { ...maybeOptions, ...ctxOrOptions }
    : ctxOrOptions;

  const targetFile = resolvePackageJsonPath(destPath);
  const pkg = buildFrontendPackageJson(ctx, mergedOptions);

  mkdirSync(path.dirname(targetFile), { recursive: true });
  writeFileSync(targetFile, `${JSON.stringify(pkg, null, 2)}\n`, {
    encoding: "utf8",
    flag: mergedOptions.overwrite === false ? "wx" : "w",
  });

  return targetFile;
}