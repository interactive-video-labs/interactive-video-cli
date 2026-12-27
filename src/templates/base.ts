import type { FileMap, TemplateScaffoldContext } from "./index.js";

export interface BaseTemplateOptions {
  includeBundleHint?: boolean;
  includeSchemaHint?: boolean;
}

export function getBaseFiles(
  ctx: TemplateScaffoldContext,
  options: BaseTemplateOptions = {}
): FileMap {
  const { includeBundleHint = true, includeSchemaHint = true } = options;

  const envLines = [
    `# Generated for ${ctx.projectName} (${ctx.wrapper} / ${ctx.backend})`,
    `IVLABS_PROFILE=${ctx.profileName}`,
    `IVLABS_API_BASE_URL=${ctx.backendUrl}`,
  ];

  if (ctx.backend !== "none") {
    envLines.push(`IVLABS_BACKEND_ADAPTER=${ctx.backend}`);
  }

  if (ctx.databaseUrl) {
    envLines.push(`DATABASE_URL=${ctx.databaseUrl}`);
  }

  const gitignoreLines = [
    "# Dependencies",
    "node_modules/",
    ".pnp.*",
    "",
    "# Build outputs",
    "dist/",
    "build/",
    ".svelte-kit/",
    ".angular/",
    "",
    "# Python / backend",
    ".venv/",
    "venv/",
    "__pycache__/",
    "*.py[cod]",
    "*.sqlite3",
    "*.db",
    "",
    "# Environment & local state",
    ".env",
    ".env.local",
    ".ivlabs/",
    "",
  ];

  const files: FileMap = {
    ".env.example": `${envLines.join("\n")}\n`,
    ".gitignore": `${gitignoreLines.join("\n")}\n`,
  };

  if (includeBundleHint || includeSchemaHint) {
    const notes = [
      `# ${ctx.projectName} Workspace Notes`,
      "",
      `- Default profile: \`${ctx.profileName}\``,
      `- Wrapper: \`${ctx.wrapper}\` (\`${ctx.wrapperPackage}\`)`,
      `- Backend: \`${ctx.backend}\``,
    ];

    if (includeSchemaHint) {
      notes.push("- Schema: `./ivlabs.schema.json`");
    }
    if (includeBundleHint) {
      notes.push("- Starter bundle: `./bundle.json`");
    }

    files[".ivlabs/README.md"] = `${notes.join("\n")}\n`;
  }

  return files;
}