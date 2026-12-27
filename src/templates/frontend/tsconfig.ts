import type { FrontendContext } from "./types";

export function getTsConfig(ctx: FrontendContext): string | null {
  if (!ctx.isTs) {
    return null;
  }

  const baseOptions: Record<string, unknown> = {
    target: "ES2022",
    useDefineForClassFields: true,
    lib: ["ES2022", "DOM", "DOM.Iterable"],
    module: "ESNext",
    skipLibCheck: true,
    moduleResolution: "bundler",
    resolveJsonModule: true,
    isolatedModules: true,
    noEmit: true,
    strict: true,
  };

  if (ctx.frontend === "react") {
    baseOptions.allowImportingTsExtensions = true;
    baseOptions.jsx = "react-jsx";
  } else if (ctx.frontend === "angular") {
    baseOptions.experimentalDecorators = true;
    baseOptions.emitDecoratorMetadata = false;
  } else if (ctx.frontend === "vue") {
    baseOptions.jsx = "preserve";
  }

  return `${JSON.stringify({ compilerOptions: baseOptions, include: ["src"] }, null, 2)}\n`;
}
