import type { TemplateScaffoldContext } from "../index";
import type { BaseTemplateOptions } from "./types";

export function getWorkspaceNotes(
  ctx: TemplateScaffoldContext,
  options: BaseTemplateOptions = {}
): string | null {
  const { includeBundleHint = true, includeSchemaHint = true } = options;
  if (!includeBundleHint && !includeSchemaHint) {
    return null;
  }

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

  return `${notes.join("\n")}\n`;
}
