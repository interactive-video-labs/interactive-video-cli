import type { FileMap, TemplateScaffoldContext } from "./index";
import { buildFallbackWrapperFiles } from "../commands/init/template-fallbacks";

function buildViteConfig(ctx: TemplateScaffoldContext): string {
  const pluginImport =
    ctx.wrapper === "react"
      ? 'import react from "@vitejs/plugin-react";'
      : ctx.wrapper === "vue"
        ? 'import vue from "@vitejs/plugin-vue";'
        : 'import { svelte } from "@sveltejs/vite-plugin-svelte";';

  const pluginCall =
    ctx.wrapper === "react" ? "react()" : ctx.wrapper === "vue" ? "vue()" : "svelte()";

  const deps =
    ctx.wrapper === "react"
      ? `"react", "react-dom", "${ctx.corePackage}"`
      : ctx.wrapper === "vue"
        ? `"vue", "${ctx.corePackage}"`
        : `"svelte", "${ctx.corePackage}"`;

  return [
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
  ].join("\n");
}

function buildReactTsConfig(): string {
  return (
    JSON.stringify(
      {
        compilerOptions: {
          target: "ES2022",
          useDefineForClassFields: true,
          lib: ["ES2022", "DOM", "DOM.Iterable"],
          module: "ESNext",
          skipLibCheck: true,
          moduleResolution: "bundler",
          allowImportingTsExtensions: true,
          resolveJsonModule: true,
          isolatedModules: true,
          noEmit: true,
          jsx: "react-jsx",
          strict: true,
        },
        include: ["src"],
      },
      null,
      2
    ) + "\n"
  );
}

function buildIndexHtml(ctx: TemplateScaffoldContext, lang: "ts" | "js"): string {
  const mountId = ctx.wrapper === "react" ? "root" : "app";
  const scriptSrc =
    ctx.wrapper === "react"
      ? lang === "js"
        ? "/src/main.jsx"
        : "/src/main.tsx"
      : lang === "js"
        ? "/src/main.js"
        : "/src/main.ts";

  return [
    "<!doctype html>",
    '<html lang="en">',
    "  <head>",
    '    <meta charset="UTF-8" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    `    <title>${ctx.projectName}</title>`,
    "  </head>",
    "  <body>",
    `    <div id="${mountId}"></div>`,
    `    <script type="module" src="${scriptSrc}"></script>`,
    "  </body>",
    "</html>",
    "",
  ].join("\n");
}

export function getFrontendFiles(ctx: TemplateScaffoldContext): FileMap {
  const lang = ctx.lang ?? "ts";
  const files: FileMap = { ...buildFallbackWrapperFiles(ctx) };

  // Remove package.json if a caller writes package.json separately via writeFrontendPackageJson.
  delete files["package.json"];

  switch (ctx.wrapper) {
    case "react": {
      const ext = lang === "js" ? "jsx" : "tsx";
      files["index.html"] = buildIndexHtml(ctx, lang);
      files[lang === "js" ? "vite.config.js" : "vite.config.ts"] = buildViteConfig(ctx);
      if (lang === "ts") {
        files["tsconfig.json"] = buildReactTsConfig();
      }
      files[`src/main.${ext}`] = [
        'import { StrictMode } from "react";',
        'import { createRoot } from "react-dom/client";',
        'import App from "./App";',
        "",
        'createRoot(document.getElementById("root")!).render(',
        "  <StrictMode>",
        "    <App />",
        "  </StrictMode>",
        ");",
        "",
      ].join("\n");
      break;
    }

    case "vue": {
      const ext = lang === "js" ? "js" : "ts";
      files["index.html"] = buildIndexHtml(ctx, lang);
      files[lang === "js" ? "vite.config.js" : "vite.config.ts"] = buildViteConfig(ctx);
      files[`src/main.${ext}`] = [
        'import { createApp } from "vue";',
        'import App from "./App.vue";',
        "",
        'createApp(App).mount("#app");',
        "",
      ].join("\n");
      break;
    }

    case "svelte": {
      const ext = lang === "js" ? "js" : "ts";
      files["index.html"] = buildIndexHtml(ctx, lang);
      files[lang === "js" ? "vite.config.js" : "vite.config.ts"] = buildViteConfig(ctx);
      files[`src/main.${ext}`] = [
        'import App from "./App.svelte";',
        "",
        "const app = new App({",
        '  target: document.getElementById("app")!,',
        "});",
        "",
        "export default app;",
        "",
      ].join("\n");
      break;
    }

    case "angular": {
      files["src/main.ts"] = [
        'import { bootstrapApplication } from "@angular/platform-browser";',
        'import { AppComponent } from "./app.component";',
        "",
        "bootstrapApplication(AppComponent).catch((err) => console.error(err));",
        "",
      ].join("\n");
      break;
    }
  }

  return files;
}