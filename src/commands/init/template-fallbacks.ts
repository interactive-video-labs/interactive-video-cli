import type { TemplateContext } from "./types";

export function buildFallbackWrapperFiles(ctx: TemplateContext): Record<string, string> {
  switch (ctx.wrapper) {
    case "react":
      return {
        "package.json":
          JSON.stringify(
            {
              name: ctx.projectName,
              private: true,
              type: "module",
              dependencies: {
                [ctx.corePackage]: ctx.coreVersion,
                [ctx.wrapperPackage]: ctx.wrapperVersion,
                react: "^18.2.0",
                "react-dom": "^18.2.0",
              },
            },
            null,
            2
          ) + "\n",
        "src/App.tsx": `import bundle from "../bundle.json";\n\nexport function App() {\n  return (\n    <main data-ivlabs-project="${ctx.projectName}">\n      <h1>${ctx.projectName}</h1>\n      <p>Entry segment: {bundle.entrySegmentId}</p>\n    </main>\n  );\n}\n\nexport default App;\n`,
      };
    case "vue":
      return {
        "package.json":
          JSON.stringify(
            {
              name: ctx.projectName,
              private: true,
              type: "module",
              dependencies: {
                [ctx.corePackage]: ctx.coreVersion,
                [ctx.wrapperPackage]: ctx.wrapperVersion,
                vue: "^3.4.0",
              },
            },
            null,
            2
          ) + "\n",
        "src/App.vue": `<script setup lang="ts">\nimport bundle from "../bundle.json";\n</script>\n\n<template>\n  <main :data-ivlabs-entry="bundle.entrySegmentId">\n    <h1>${ctx.projectName}</h1>\n  </main>\n</template>\n`,
      };
    case "angular":
      return {
        "package.json":
          JSON.stringify(
            {
              name: ctx.projectName,
              private: true,
              dependencies: {
                [ctx.corePackage]: ctx.coreVersion,
                [ctx.wrapperPackage]: ctx.wrapperVersion,
              },
            },
            null,
            2
          ) + "\n",
        "src/app.component.ts": `import { Component } from "@angular/core";\n\n@Component({\n  selector: "app-root",\n  standalone: true,\n  template: \`<h1>${ctx.projectName}</h1>\`,\n})\nexport class AppComponent {}\n`,
      };
    case "svelte":
      return {
        "package.json":
          JSON.stringify(
            {
              name: ctx.projectName,
              private: true,
              dependencies: {
                [ctx.corePackage]: ctx.coreVersion,
                [ctx.wrapperPackage]: ctx.wrapperVersion,
                svelte: "^4.2.0",
              },
            },
            null,
            2
          ) + "\n",
        "src/App.svelte": `<script lang="ts">\n  import bundle from "../bundle.json";\n</script>\n\n<main data-entry={bundle.entrySegmentId}>\n  <h1>${ctx.projectName}</h1>\n</main>\n`,
      };
    case "vanilla":
      return {
        "package.json":
          JSON.stringify(
            {
              name: ctx.projectName,
              private: true,
              type: "module",
              dependencies: {
                [ctx.corePackage]: ctx.coreVersion,
              },
            },
            null,
            2
          ) + "\n",
        "src/main.ts": `import bundle from "../bundle.json";\n\nconsole.log("${ctx.projectName}", bundle.entrySegmentId);\n`,
      };
  }
}

export function buildFallbackBackendFile(ctx: TemplateContext): {
  relPath: string;
  content: string;
} | null {
  if (ctx.backend === "none") {
    return null;
  }

  if (ctx.backend === "fastapi") {
    return {
      relPath: "server/app/main.py",
      content: `from fastapi import FastAPI\n\napp = FastAPI(title="${ctx.projectName}")\n\n@app.get("/health")\ndef health():\n    return {"status": "ok", "adapter": "fastapi"}\n`,
    };
  }

  return {
    relPath: "server/app/__init__.py",
    content: `from flask import Flask, jsonify\n\ndef create_app() -> Flask:\n    app = Flask("${ctx.projectName}")\n\n    @app.get("/health")\n    def health():\n        return jsonify({"status": "ok", "adapter": "flask"})\n\n    return app\n`,
  };
}