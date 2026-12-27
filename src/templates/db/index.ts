import { DEFAULT_DB_URLS, type DbKind } from "../../config/index";
import type { FileMap } from "../index";
import { getPostgresCompose } from "./compose";
import { getDbReadme } from "./readme";
import { getDbModule } from "./sqlalchemy";
import type { DbContext, DbTemplateInput } from "./types";

export { DEFAULT_DB_URLS, type DbKind };
export type { DbContext, DbTemplateInput } from "./types";

export function getDbFiles(input: DbTemplateInput): FileMap {
  const { projectName, backend = "none", db = "sqlite" } = input;
  if (backend === "none" || db === "none") {
    return {};
  }

  const ctx: DbContext = {
    projectName,
    backend,
    db,
    databaseUrl: input.databaseUrl || DEFAULT_DB_URLS[db],
  };

  const files: FileMap = {
    "app/db.py": getDbModule(ctx),
    "db/README.md": getDbReadme(ctx),
  };

  if (db === "postgres") {
    files["db/docker-compose.yml"] = getPostgresCompose(ctx);
  }

  return files;
}
