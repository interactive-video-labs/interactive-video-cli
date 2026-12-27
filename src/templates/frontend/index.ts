import {
  DEFAULT_BACKEND_URL,
  DEFAULT_CORE_PACKAGE,
  WRAPPER_PACKAGES,
} from "../../config/index";
import type { FileMap } from "../index";
import { getAngularFiles } from "./angular";
import { getIndexHtml } from "./html";
import { getPnpmWorkspaceYaml } from "./pnpm";
import { getReactFiles } from "./react";
import { getSvelteFiles } from "./svelte";
import { getTsConfig } from "./tsconfig";
import type {
  FrameworkFileMap,
  FrontendContext,
  FrontendKind,
  FrontendTemplateInput,
} from "./types";
import { getVanillaFiles } from "./vanilla";
import { getViteConfig } from "./viteConfig";
import { getVueFiles } from "./vue";

export type { FrontendContext, FrontendKind, FrontendTemplateInput } from "./types";

function getFrameworkFiles(frontend: FrontendKind, ctx: FrontendContext): FrameworkFileMap {
  switch (frontend) {
    case "react":
      return getReactFiles(ctx);
    case "vue":
      return getVueFiles(ctx);
    case "angular":
      return getAngularFiles(ctx);
    case "svelte":
      return getSvelteFiles(ctx);
    case "vanilla":
    default:
      return getVanillaFiles(ctx);
  }
}

export function getFrontendFiles(input: FrontendTemplateInput): FileMap {
  const {
    projectName,
    lang = "ts",
    backend = "none",
    corePackage = DEFAULT_CORE_PACKAGE,
    pm = "pnpm",
  } = input;
  const frontend: FrontendKind = input.frontend ?? input.wrapper ?? "vanilla";
  const isTs = lang === "ts";
  const ext = isTs ? "ts" : "js";
  const wrapperPkg =
    frontend === "vanilla" ? undefined : WRAPPER_PACKAGES[frontend];
  const apiBaseUrl =
    backend !== "none" ? input.backendUrl ?? DEFAULT_BACKEND_URL : "";

  const ctx: FrontendContext = {
    projectName,
    frontend,
    lang,
    backend,
    isTs,
    ext,
    corePackage,
    wrapperPkg,
    apiBaseUrl,
    pm,
  };

  const viteCfg = getViteConfig(ctx);
  const tsConfig = getTsConfig(ctx);
  const pnpmWorkspace = getPnpmWorkspaceYaml(ctx);
  const frameworkFiles = getFrameworkFiles(frontend, ctx);

  const files: FileMap = {
    "index.html": getIndexHtml(ctx),
  };

  if (viteCfg) {
    files[viteCfg.filename] = viteCfg.content;
  }

  if (tsConfig) {
    files["tsconfig.json"] = tsConfig;
  }

  if (pnpmWorkspace) {
    files["pnpm-workspace.yaml"] = pnpmWorkspace;
  }

  for (const [relPath, content] of Object.entries(frameworkFiles)) {
    if (content == null) continue;
    files[relPath.startsWith("src/") ? relPath : `src/${relPath}`] = content;
  }

  return files;
}
