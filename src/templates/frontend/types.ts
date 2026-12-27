import type {
  BackendKind,
  LangKind,
  NullableFileMap,
  PackageManager,
  WrapperKind,
} from "../../config/types";

export type FrontendKind = WrapperKind;

export interface FrontendTemplateInput {
  projectName: string;
  frontend?: FrontendKind;
  wrapper?: WrapperKind;
  lang?: LangKind;
  backend?: BackendKind;
  backendUrl?: string;
  corePackage?: string;
  pm?: PackageManager;
}

export interface FrontendContext {
  projectName: string;
  frontend: FrontendKind;
  lang: LangKind;
  backend: BackendKind;
  isTs: boolean;
  ext: "ts" | "js";
  corePackage: string;
  wrapperPkg: string | undefined;
  apiBaseUrl: string;
  pm: PackageManager;
}

export interface ViteConfigOutput {
  filename: string;
  content: string;
}

export type FrameworkFileMap = NullableFileMap;
