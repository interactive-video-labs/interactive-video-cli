import type { BackendKind, WrapperKind } from "../../config/index";
import type { TemplateLang } from "../index";

export type FrontendKind = WrapperKind | "vanilla";

export interface FrontendTemplateInput {
  projectName: string;
  frontend?: FrontendKind;
  wrapper?: WrapperKind;
  lang?: TemplateLang;
  backend?: BackendKind;
  backendUrl?: string;
  corePackage?: string;
  pm?: "pnpm" | "npm" | "yarn";
}

export interface FrontendContext {
  projectName: string;
  frontend: FrontendKind;
  lang: TemplateLang;
  backend: BackendKind;
  isTs: boolean;
  ext: "ts" | "js";
  corePackage: string;
  wrapperPkg: string | undefined;
  apiBaseUrl: string;
  pm: "pnpm" | "npm" | "yarn";
}

export interface ViteConfigOutput {
  filename: string;
  content: string;
}

export type FrameworkFileMap = Record<string, string | null | undefined>;
