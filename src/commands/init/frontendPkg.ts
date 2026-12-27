import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { TemplateContext } from "./types.js";

export type FrontendLang = "ts" | "js";
export type PackageManager = "pnpm" | "npm" | "yarn";

export interface FrontendPkgOptions {
  projectName?: string;
  frontend?: TemplateContext["wrapper"];
  lang?: FrontendLang;
  pm?: PackageManager;
  corePackage?: string;
  coreVersion?: string;
  wrapperPackage?: string;
  wrapperVersion?: string;
  overwrite?: boolean;
}

export function buildFrontendPackageJson(
  ctx: Pick<
    TemplateContext,
    "projectName" | "wrapper" | "corePackage" | "coreVersion" | "wrapperPackage" | "wrapperVersion"
  >,
  options: Omit<FrontendPkgOptions, "overwrite"> = {}
): Record<string, unknown> {
  const name = options.projectName ?? ctx.projectName;
  const wrapper = options.frontend ?? ctx.wrapper;
  const lang: FrontendLang = options.lang ?? "ts";
  const corePackage = options.corePackage ?? ctx.corePackage;
  const coreVersion = options.coreVersion ?? ctx.coreVersion;
  const wrapperPackage = options.wrapperPackage ?? ctx.wrapperPackage;
  const wrapperVersion = options.wrapperVersion ?? ctx.wrapperVersion;

  const dependencies: Record<string, string> = {
    [corePackage]: coreVersion,
    [wrapperPackage]: wrapperVersion,
  };

  const devDependencies: Record<string, string> = {
    vite: "^5.4.0",
  };

  const scripts: Record<string, string> = {
    dev: "vite",
    build: "vite build",
    preview: "vite preview",
  };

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

/**
 * Writes `package.json` to `destPath` (accepts either a target file path or a directory).
 */
export function writeFrontendPackageJson(
  destPath: string,
  ctxOrOptions: TemplateContext | (FrontendPkgOptions & Partial<TemplateContext>),
  maybeOptions: FrontendPkgOptions = {}
): string {
  const isContext = "wrapper" in ctxOrOptions && "wrapperPackage" in ctxOrOptions;
  const ctx: TemplateContext = isContext
    ? (ctxOrOptions as TemplateContext)
    : {
        projectName: ctxOrOptions.projectName ?? "ivlabs-app",
        wrapper: ctxOrOptions.frontend ?? "react",
        backend: "none",
        corePackage: ctxOrOptions.corePackage ?? "@interactive-video-labs/core",
        coreVersion: ctxOrOptions.coreVersion ?? "^0.3.0",
        pythonCoreVersion: ">=0.3.2,<0.4.0",
        backendVersion: ">=0.3.2,<0.4.0",
        wrapperPackage:
          ctxOrOptions.wrapperPackage ??
          `@interactive-video-labs/${ctxOrOptions.frontend ?? "react"}`,
        wrapperVersion: ctxOrOptions.wrapperVersion ?? "^0.1.0",
        profileName: "local",
        backendUrl: "http://localhost:8000",
      };

  const mergedOptions: FrontendPkgOptions = isContext
    ? { ...maybeOptions, ...ctxOrOptions }
    : ctxOrOptions;

  const targetFile = destPath.endsWith("package.json")
    ? destPath
    : path.join(destPath, "package.json");

  const pkg = buildFrontendPackageJson(ctx, mergedOptions);
  mkdirSync(path.dirname(targetFile), { recursive: true });
  writeFileSync(targetFile, `${JSON.stringify(pkg, null, 2)}\n`, {
    encoding: "utf8",
    flag: mergedOptions.overwrite === false ? "wx" : "w",
  });

  return targetFile;
}