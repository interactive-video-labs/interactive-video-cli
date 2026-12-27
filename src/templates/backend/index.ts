import { DEFAULT_BACKEND_URL } from "../../config/defaults";
import type { FileMap } from "../index";
import { getFastApiFiles } from "./fastapi";
import { getFlaskFiles } from "./flask";
import { getBackendGitignore } from "./gitignore";
import type { BackendContext, BackendFileMap, BackendTemplateInput } from "./types";

export type { BackendContext, BackendFileMap, BackendTemplateInput } from "./types";

function getAdapterFiles(ctx: BackendContext): BackendFileMap {
  switch (ctx.backend) {
    case "fastapi":
      return getFastApiFiles(ctx);
    case "flask":
      return getFlaskFiles(ctx);
  }
}

export function getBackendFiles(input: BackendTemplateInput): FileMap {
  const { projectName, backend = "none", backendUrl = DEFAULT_BACKEND_URL } = input;
  if (backend === "none") {
    return {};
  }

  const ctx: BackendContext = {
    projectName,
    backend,
    backendUrl,
  };

  const files: FileMap = {
    ".gitignore": getBackendGitignore(),
  };

  for (const [relPath, content] of Object.entries(getAdapterFiles(ctx))) {
    if (content == null) continue;
    files[relPath] = content;
  }

  return files;
}
