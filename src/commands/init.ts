import { access, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPrompter } from "../utils/prompts.js";
import { DEFAULT_IVLABS_CONFIG, type BackendKind, type WrapperKind } from "../config/ivlabsConfig.js";
import { buildLessonBundleJsonSchema, type LessonBundle } from "../schema/lessonBundle.js";
import {
  detectPackageManager,
  runPackageInstall,
  type InstallResult,
  type PackageManager,
} from "../utils/packageManager.js";

export interface InitOptions {
  wrapper?: WrapperKind;
  backend?: BackendKind;
  profile?: string;
  backendUrl?: string;
  starterBundle?: boolean;
  writeSchema?: boolean;
  writeTemplates?: boolean;
  interactive?: boolean;
  yes?: boolean;
  json?: boolean;
  install?: boolean;
  pm?: PackageManager;
  dryRunInstall?: boolean;
}

interface TemplateContext {
  projectName: string;
  wrapper: WrapperKind;
  backend: BackendKind;
  corePackage: string;
  coreVersion: string;
  wrapperPackage: string;
  wrapperVersion: string;
  profileName: string;
  backendUrl: string;
}

const WRAPPER_CHOICES = [
  { value: "react", label: "React", hint: "@interactive-video-labs/react" },
  { value: "vue", label: "Vue 3", hint: "@interactive-video-labs/vue" },
  { value: "angular", label: "Angular 15+", hint: "@interactive-video-labs/angular" },
  { value: "svelte", label: "Svelte / SvelteKit", hint: "@interactive-video-labs/svelte" },
] as const satisfies ReadonlyArray<{ value: WrapperKind; label: string; hint: string }>;

const WRAPPER_PACKAGES: Record<WrapperKind, string> = {
  react: "@interactive-video-labs/react",
  vue: "@interactive-video-labs/vue",
  angular: "@interactive-video-labs/angular",
  svelte: "@interactive-video-labs/svelte",
};

const BACKEND_CHOICES = [
  { value: "none", label: "None", hint: "Frontend-only bundle" },
  { value: "fastapi", label: "FastAPI", hint: "interactive-video-labs-fastapi" },
  { value: "flask", label: "Flask", hint: "interactive-video-labs-flask" },
] as const satisfies ReadonlyArray<{ value: BackendKind; label: string; hint: string }>;

const PACKAGE_MANAGER_CHOICES = [
  { value: "pnpm", label: "pnpm", hint: "Fast, strict lockfile (recommended)" },
  { value: "npm", label: "npm", hint: "Default Node.js package manager" },
  { value: "yarn", label: "yarn", hint: "Classic / Berry yarn workflow" },
] as const satisfies ReadonlyArray<{ value: PackageManager; label: string; hint: string }>;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATES_ROOT = path.resolve(__dirname, "../../templates");

async function pathExists(targetPath: string): Promise<boolean> {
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
    .replaceAll("{{wrapperPackage}}", ctx.wrapperPackage)
    .replaceAll("{{wrapperVersion}}", ctx.wrapperVersion)
    .replaceAll("{{profileName}}", ctx.profileName)
    .replaceAll("{{backendUrl}}", ctx.backendUrl);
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
                [ctx.corePackage]: "^0.1.0",
                [ctx.wrapperPackage]: "^0.1.0",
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
                [ctx.corePackage]: "^0.1.0",
                [ctx.wrapperPackage]: "^0.1.0",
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
                [ctx.corePackage]: "^0.1.0",
                [ctx.wrapperPackage]: "^0.1.0",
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
                [ctx.corePackage]: "^0.1.0",
                [ctx.wrapperPackage]: "^0.1.0",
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

async function materializeWrapper(dest: string, ctx: TemplateContext): Promise<string[]> {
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

async function materializeBackend(dest: string, ctx: TemplateContext): Promise<string[]> {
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

function createStarterBundle(): LessonBundle {
  return {
    version: "0.1.0",
    entrySegmentId: "intro",
    segments: [
      {
        id: "intro",
        title: "Introduction",
        videoUrl: "https://example.com/intro.mp4",
        duration: 60,
        isEntry: true,
        nextSegmentId: "outro",
      },
      {
        id: "outro",
        title: "Summary",
        videoUrl: "https://example.com/outro.mp4",
        duration: 30,
      },
    ],
    cues: [
      {
        id: "cue-1",
        time: 15,
        segmentId: "intro",
        interactionType: "choice",
        prompt: "What did you notice first?",
        options: [
          { id: "opt-a", label: "Branch A", value: "a" },
          { id: "opt-b", label: "Branch B", value: "b" },
        ],
      },
    ],
  };
}

export async function runInit(targetDir: string | undefined, opts: InitOptions = {}) {
  const prompter = createPrompter(Boolean(opts.yes) || opts.interactive === false);

  let resolvedDir: string;
  let wrapper: WrapperKind;
  let backend: BackendKind;
  let profileName: string;
  let backendUrl: string | undefined;
  let writeStarterBundle: boolean;
  let writeSchema: boolean;
  let writeTemplates: boolean;
  let shouldInstall: boolean;
  let pm: PackageManager | undefined = opts.pm;

  try {
    resolvedDir =
      targetDir ??
      (await prompter.askText("Project directory", {
        defaultValue: ".",
        required: true,
      }));

    wrapper =
      opts.wrapper ??
      (await prompter.askChoice("Select frontend wrapper", WRAPPER_CHOICES, "react"));

    backend =
      opts.backend ??
      (await prompter.askChoice("Select Python backend adapter", BACKEND_CHOICES, "none"));

    if (backend === "none") {
      profileName = opts.profile ?? "local";
      backendUrl = opts.backendUrl;
    } else {
      profileName =
        opts.profile ??
        (await prompter.askText("Backend profile name", {
          defaultValue: "local",
          required: true,
        }));

      backendUrl =
        opts.backendUrl ??
        (await prompter.askText("Backend base URL", {
          defaultValue: "http://localhost:8000",
          required: true,
        }));
    }

    writeStarterBundle =
      opts.starterBundle ??
      (await prompter.askConfirm("Create starter lesson bundle (bundle.json)?", true));

    writeSchema =
      opts.writeSchema ??
      (await prompter.askConfirm("Write JSON Schema file (ivlabs.schema.json)?", true));

    writeTemplates =
      opts.writeTemplates ??
      (await prompter.askConfirm("Scaffold wrapper & backend starter templates?", true));

    shouldInstall =
      opts.install ??
      (await prompter.askConfirm("Install dependencies now?", true));

    pm = opts.pm ??
      (await prompter.askChoice("Select package manager", PACKAGE_MANAGER_CHOICES, "pnpm"));

    if (shouldInstall && !pm) {
      const candidateDest = path.resolve(process.cwd(), resolvedDir);
      const detectedPm = await detectPackageManager(candidateDest);
      pm = await prompter.askChoice(
        "Select package manager",
        PACKAGE_MANAGER_CHOICES,
        detectedPm
      );
    }
  } finally {
    prompter.close();
  }

  const dest = path.resolve(process.cwd(), resolvedDir);
  await mkdir(dest, { recursive: true });

  const resolvedBackendUrl = backendUrl ?? "http://localhost:8000";
  const ctx: TemplateContext = {
    projectName: path.basename(dest) || "ivlabs-project",
    wrapper,
    backend,
    corePackage: DEFAULT_IVLABS_CONFIG.corePackage,
    coreVersion: "^0.1.0",
    wrapperPackage: WRAPPER_PACKAGES[wrapper],
    wrapperVersion: "^0.1.0",
    profileName,
    backendUrl: resolvedBackendUrl,
  };

  const profiles = {
    ...structuredClone(DEFAULT_IVLABS_CONFIG.profiles!),
    ...(backendUrl
      ? {
        [profileName]: {
          baseUrl: backendUrl,
          adapter: backend === "flask" ? "flask" : "fastapi",
          timeoutMs: 10_000,
        },
      }
      : {}),
  };

  const config = {
    $schema: "./ivlabs.schema.json",
    wrapper,
    backend,
    corePackage: DEFAULT_IVLABS_CONFIG.corePackage,
    defaultProfile: profileName,
    profiles,
  };

  const writtenFiles = ["ivlabs.config.json"];
  await writeFile(
    path.join(dest, "ivlabs.config.json"),
    `${JSON.stringify(config, null, 2)}\n`,
    "utf8"
  );

  if (writeSchema) {
    await writeFile(
      path.join(dest, "ivlabs.schema.json"),
      `${JSON.stringify(buildLessonBundleJsonSchema(), null, 2)}\n`,
      "utf8"
    );
    writtenFiles.push("ivlabs.schema.json");
  }

  if (writeStarterBundle) {
    await writeFile(
      path.join(dest, "bundle.json"),
      `${JSON.stringify(createStarterBundle(), null, 2)}\n`,
      "utf8"
    );
    writtenFiles.push("bundle.json");
  }

  if (writeTemplates) {
    const wrapperFiles = await materializeWrapper(dest, ctx);
    const backendFiles = await materializeBackend(dest, ctx);
    writtenFiles.push(...wrapperFiles, ...backendFiles);
  }

  let installResult: InstallResult | undefined;
  if (shouldInstall && (await pathExists(path.join(dest, "package.json")))) {
    const resolvedPm = pm ?? (await detectPackageManager(dest));
    installResult = await runPackageInstall({
      cwd: dest,
      pm: resolvedPm,
      dryRun: Boolean(opts.dryRunInstall),
    });
  }

  const result = {
    status: "initialized",
    directory: dest,
    files: writtenFiles,
    ...config,
    shouldInstall,
    ...(installResult ? { install: installResult } : {}),
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    console.log(
      `Initialized Interactive Video Labs project in ${dest} (${wrapper} / ${backend}, profile: ${profileName})`
    );
    console.log(`Generated: ${writtenFiles.join(", ")}`);
    if (installResult) {
      const mode = installResult.dryRun ? " (dry-run)" : "";
      console.log(
        `Dependencies: ${installResult.pm} ${installResult.args.join(" ")}${mode}`
      );
    }
  }

  return result;
}