import type { DbKind, FileMap, LangKind, PackageManager, TemplateContext } from "../config/types";

export type { DbKind as TemplateDb, FileMap, LangKind as TemplateLang, TemplateContext };

export interface TemplateScaffoldContext extends TemplateContext {
  lang?: LangKind;
  pm?: PackageManager;
  db?: DbKind;
  databaseUrl?: string;
}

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
