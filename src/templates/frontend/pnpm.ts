import type { FrontendContext } from "./types";

export function getPnpmWorkspaceYaml(ctx: FrontendContext): string | null {
  if (ctx.pm !== "pnpm" || ctx.frontend === "angular") {
    return null;
  }

  return ["allowBuilds:", "  esbuild: true", ""].join("\n");
}
