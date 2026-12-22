import { access, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { TemplateContext } from "./types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATES_ROOT = path.resolve(__dirname, "../../../templates");

export async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function interpolateTemplate(content: string, ctx: TemplateContext): string {
  return content
    .replaceAll("{{projectName}}", ctx.projectName)
    .replaceAll("{{wrapper}}", ctx.wrapper)
    .replaceAll("{{backend}}", ctx.backend)
    .replaceAll("{{corePackage}}", ctx.corePackage)
    .replaceAll("{{coreVersion}}", ctx.coreVersion)
    .replaceAll("{{pythonCoreVersion}}", ctx.pythonCoreVersion)
    .replaceAll("{{backendVersion}}", ctx.backendVersion)
    .replaceAll("{{wrapperPackage}}", ctx.wrapperPackage)
    .replaceAll("{{wrapperVersion}}", ctx.wrapperVersion)
    .replaceAll("{{profileName}}", ctx.profileName)
    .replaceAll("{{backendUrl}}", ctx.backendUrl)
    .replaceAll("{{apiBaseUrl}}", ctx.backendUrl);
}

async function copyTemplateTree(
  srcDir: string,
  destDir: string,
  ctx: TemplateContext,
  relPrefix = ""
): Promise<string[]> {
  if (!(await pathExists(srcDir))) {
    return [];
  }

  const entries = await readdir(srcDir, { withFileTypes: true });
  const written: string[] = [];

  for (const entry of entries) {
    if (entry.name === "template.json") {
      continue;
    }

    const srcPath = path.join(srcDir, entry.name);
    const outName = entry.name.endsWith(".tmpl") ? entry.name.slice(0, -5) : entry.name;
    const relPath = relPrefix ? `${relPrefix}/${outName}` : outName;
    const destPath = path.join(destDir, outName);

    if (entry.isDirectory()) {
      await mkdir(destPath, { recursive: true });
      const nested = await copyTemplateTree(srcPath, destPath, ctx, relPath);
      written.push(...nested);
      continue;
    }

    if (!entry.isFile()) {
      continue;
    }

    const raw = await readFile(srcPath, "utf8");
    if (!raw.trim()) {
      continue;
    }

    await mkdir(path.dirname(destPath), { recursive: true });
    await writeFile(destPath, interpolateTemplate(raw, ctx), "utf8");
    written.push(relPath);
  }

  return written;
}

function buildFallbackWrapperFiles(ctx: TemplateContext): Record<string, string> {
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
  }
}

export async function materializeWrapper(dest: string, ctx: TemplateContext): Promise<string[]> {
  const wrapperTemplateDir = path.join(TEMPLATES_ROOT, "wrappers", ctx.wrapper);
  const copied = await copyTemplateTree(wrapperTemplateDir, dest, ctx);
  if (copied.length > 0) {
    return copied;
  }

  const fallbacks = buildFallbackWrapperFiles(ctx);
  const written: string[] = [];
  for (const [relPath, content] of Object.entries(fallbacks)) {
    const fullPath = path.join(dest, relPath);
    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, content, "utf8");
    written.push(relPath);
  }
  return written;
}

export async function materializeBackend(dest: string, ctx: TemplateContext): Promise<string[]> {
  if (ctx.backend === "none") {
    return [];
  }

  const backendDest = path.join(dest, "server");
  const backendTemplateDir = path.join(TEMPLATES_ROOT, "backends", ctx.backend);
  const copied = await copyTemplateTree(backendTemplateDir, backendDest, ctx, "server");
  if (copied.length > 0) {
    return copied;
  }

  const fallbackRel =
    ctx.backend === "fastapi" ? "server/app/main.py" : "server/app/__init__.py";
  const fallbackContent =
    ctx.backend === "fastapi"
      ? `from fastapi import FastAPI\n\napp = FastAPI(title="${ctx.projectName}")\n\n@app.get("/health")\ndef health():\n    return {"status": "ok", "adapter": "fastapi"}\n`
      : `from flask import Flask, jsonify\n\ndef create_app() -> Flask:\n    app = Flask("${ctx.projectName}")\n\n    @app.get("/health")\n    def health():\n        return jsonify({"status": "ok", "adapter": "flask"})\n\n    return app\n`;

  const fullPath = path.join(dest, fallbackRel);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, fallbackContent, "utf8");
  return [fallbackRel];
}