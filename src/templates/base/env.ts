import type { TemplateScaffoldContext } from "../index";

export function getEnvExample(ctx: TemplateScaffoldContext): string {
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

  return `${envLines.join("\n")}\n`;
}
