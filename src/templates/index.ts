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
  db?: import("../config/choices").DbKind;
  databaseUrl?: string;
}

export type FileMap = Record<string, string>;

export { getBaseFiles, type BaseTemplateOptions } from "./base";
export { getFrontendFiles } from "./frontend";
export { getBackendFiles } from "./backend";
export { getDbFiles, DEFAULT_DB_URLS, type DbKind } from "./db";
