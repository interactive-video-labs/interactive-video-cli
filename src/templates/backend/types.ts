import type { BackendKind, NullableFileMap } from "../../config/types";

export interface BackendTemplateInput {
  projectName: string;
  backend?: BackendKind;
  backendUrl?: string;
}

export interface BackendContext {
  projectName: string;
  backend: Exclude<BackendKind, "none">;
  backendUrl: string;
}

export type BackendFileMap = NullableFileMap;
