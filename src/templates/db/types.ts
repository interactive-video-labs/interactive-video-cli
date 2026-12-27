import type { BackendKind, DbKind, NullableFileMap } from "../../config/types";

export interface DbTemplateInput {
  projectName: string;
  backend?: BackendKind;
  db?: DbKind;
  databaseUrl?: string;
}

export interface DbContext {
  projectName: string;
  backend: Exclude<BackendKind, "none">;
  db: Exclude<DbKind, "none">;
  databaseUrl: string;
}

export type DbFileMap = NullableFileMap;
