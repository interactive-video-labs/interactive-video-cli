import type { FrontendContext, ViteConfigOutput } from "./types";

export function getViteConfig(ctx: FrontendContext): ViteConfigOutput | null {
  if (ctx.frontend === "angular") {
    return null;
  }

  const filename = ctx.isTs ? "vite.config.ts" : "vite.config.js";

  if (ctx.frontend === "vanilla") {
    return {
      filename,
      content: [
        'import { defineConfig } from "vite";',
        "",
        "export default defineConfig({",
        "  optimizeDeps: {",
        `    include: ["${ctx.corePackage}"],`,
        "  },",
        "  build: {",
        "    rollupOptions: {",
        '      input: "./index.html",',
        "    },",
        "  },",
        "});",
        "",
      ].join("\n"),
    };
  }

  const pluginImport =
    ctx.frontend === "react"
      ? 'import react from "@vitejs/plugin-react";'
      : ctx.frontend === "vue"
        ? 'import vue from "@vitejs/plugin-vue";'
        : 'import { svelte } from "@sveltejs/vite-plugin-svelte";';

  const pluginCall =
    ctx.frontend === "react" ? "react()" : ctx.frontend === "vue" ? "vue()" : "svelte()";

  const deps =
    ctx.frontend === "react"
      ? `"react", "react-dom", "${ctx.corePackage}"`
      : ctx.frontend === "vue"
        ? `"vue", "${ctx.corePackage}"`
        : `"svelte", "${ctx.corePackage}"`;

  return {
    filename,
    content: [
      'import { defineConfig } from "vite";',
      pluginImport,
      "",
      "export default defineConfig({",
      `  plugins: [${pluginCall}],`,
      "  optimizeDeps: {",
      `    include: [${deps}],`,
      "  },",
      "  build: {",
      "    rollupOptions: {",
      '      input: "./index.html",',
      "    },",
      "  },",
      "});",
      "",
    ].join("\n"),
  };
}
