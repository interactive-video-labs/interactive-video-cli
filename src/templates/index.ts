export type { TemplateContext } from "../commands/init/types";

export type TemplateLang = "ts" | "js";
export type { DbKind as TemplateDb } from "../config/choices";

export interface TemplateScaffoldContext {
  projectName: string;
  wrapper: import("../config/ivlabsConfig").WrapperKind;
  backend: import("../config/ivlabsConfig").BackendKind;
  corePackage: string;
  coreVersion: string;
  pythonCoreVersion: string;
  backendVersion: string;
  wrapperPackage: string;
  wrapperVersion: string;
  profileName: string;
  backendUrl: string;
  lang?: TemplateLang;
  pm?: "pnpm" | "npm" | "yarn";
  db?: import("../config/choices").DbKind;
  databaseUrl?: string;
}

export type FileMap = Record<string, string>;

export { getBaseFiles, type BaseTemplateOptions } from "./base/index";
export {
  getFrontendFiles,
  type FrontendContext,
  type FrontendKind,
  type FrontendTemplateInput,
} from "./frontend/index";
export {
  getBackendFiles,
  type BackendContext,
  type BackendFileMap,
  type BackendTemplateInput,
} from "./backend/index";
export {
  getDbFiles,
  DEFAULT_DB_URLS,
  type DbContext,
  type DbKind,
  type DbTemplateInput,
} from "./db/index";
