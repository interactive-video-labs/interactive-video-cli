import type { BackendKind } from "../../config/index";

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

export type BackendFileMap = Record<string, string | null | undefined>;
