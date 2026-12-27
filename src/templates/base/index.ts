import type { FileMap, TemplateScaffoldContext } from "../index";
import { getEnvExample } from "./env";
import { getRootGitignore } from "./gitignore";
import { getWorkspaceNotes } from "./notes";
import type { BaseTemplateOptions } from "./types";

export type { BaseTemplateOptions } from "./types";

export function getBaseFiles(
  ctx: TemplateScaffoldContext,
  options: BaseTemplateOptions = {}
): FileMap {
  const files: FileMap = {
    ".env.example": getEnvExample(ctx),
    ".gitignore": getRootGitignore(),
  };

  const notes = getWorkspaceNotes(ctx, options);
  if (notes !== null) {
    files[".ivlabs/README.md"] = notes;
  }

  return files;
}
