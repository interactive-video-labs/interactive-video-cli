export type WrapperKind = "vanilla" | "react" | "vue" | "angular" | "svelte";
export type BackendKind = "none" | "fastapi" | "flask";
export type PackageManager = "npm" | "pnpm" | "yarn";
export type DbKind = "none" | "sqlite" | "postgres";
export type LangKind = "ts" | "js";

export type FileMap = Record<string, string>;
export type NullableFileMap = Record<string, string | null | undefined>;

export interface TemplateContext {
  projectName: string;
  wrapper: WrapperKind;
  lang?: LangKind;
  pm?: PackageManager;
  backend: BackendKind;
  corePackage: string;
  coreVersion: string;
  pythonCoreVersion: string;
  backendVersion: string;
  wrapperPackage: string;
  wrapperVersion: string;
  profileName: string;
  backendUrl: string;
}
