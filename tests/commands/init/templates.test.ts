import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { materializeBackend, materializeWrapper } from "../../../src/commands/init/templates";
import type { TemplateContext } from "../../../src/commands/init/types";
import { getBackendFiles } from "../../../src/templates/backend/index";
import { getBaseFiles } from "../../../src/templates/base/index";
import { getDbFiles } from "../../../src/templates/db/index";
import { getFrontendFiles } from "../../../src/templates/frontend/index";

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "ivlabs-backend-template-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true }))
  );
});

describe("materializeBackend", () => {
  it.each(["fastapi", "flask"] as const)(
    "interpolates the %s Python dependency version",
    async (backend) => {
      const dest = await makeTempDir();
      const context: TemplateContext = {
        projectName: "test-project",
        wrapper: "react",
        backend,
        corePackage: "@interactive-video-labs/core",
        coreVersion: "^0.1.0",
        pythonCoreVersion: ">=0.3.2,<0.4.0",
        backendVersion:
          backend === "fastapi" ? ">=0.3.2,<0.4.0" : ">=0.1.3,<0.2.0",
        wrapperPackage: "@interactive-video-labs/react",
        wrapperVersion: "^0.1.0",
        profileName: "local",
        backendUrl: "http://localhost:8000",
      };

      await materializeBackend(dest, context);

      const manifest = await readFile(
        path.join(dest, "server", "pyproject.toml"),
        "utf8"
      );
      const gitignore = await readFile(path.join(dest, "server", ".gitignore"), "utf8");
      const appFile =
        backend === "fastapi" ? "app/main.py" : "app/__init__.py";
      const appSource = await readFile(path.join(dest, "server", appFile), "utf8");
      expect(manifest).toContain(
        'interactive-video-labs-core = ">=0.3.2,<0.4.0"'
      );
      expect(manifest).toContain(
        backend === "fastapi"
          ? 'interactive-video-labs-fastapi = ">=0.3.2,<0.4.0"'
          : 'interactive-video-labs-flask = ">=0.1.3,<0.2.0"'
      );
      expect(manifest).toContain(
        'sqlalchemy = { version = ">=2.0.0,<3.0.0", extras = ["asyncio"] }'
      );
      expect(manifest).not.toContain("{{pythonCoreVersion}}");
      expect(manifest).not.toContain("{{backendVersion}}");
      expect(gitignore).toContain("__pycache__/");
      expect(appSource).toContain("http://localhost:8000");
      expect(appSource).not.toContain("{{apiBaseUrl}}");
    }
  );
});

describe("materializeWrapper", () => {
  it("writes a valid React project with package.json, Vite config, tsconfig, and entry point", async () => {
    const dest = await makeTempDir();
    const context: TemplateContext = {
      projectName: "test-react-app",
      wrapper: "react",
      backend: "none",
      corePackage: "@interactive-video-labs/core",
      coreVersion: "^0.1.0",
      pythonCoreVersion: ">=0.3.2,<0.4.0",
      backendVersion: ">=0.3.2,<0.4.0",
      wrapperPackage: "@interactive-video-labs/react",
      wrapperVersion: "^0.1.0",
      profileName: "local",
      backendUrl: "http://localhost:8000",
    };

    const written = await materializeWrapper(dest, context);
    expect(written).toContain("package.json");
    expect(written).toContain("index.html");
    expect(written).toContain("vite.config.ts");
    expect(written).toContain("tsconfig.json");
    expect(written).toContain("src/main.tsx");
    expect(written).toContain("src/App.tsx");

    const pkg = JSON.parse(await readFile(path.join(dest, "package.json"), "utf8"));
    expect(pkg.name).toBe("test-react-app");
    expect(pkg.dependencies["@interactive-video-labs/core"]).toBe("^0.1.0");
    expect(pkg.dependencies["@interactive-video-labs/react"]).toBe("^0.1.0");

    const indexHtml = await readFile(path.join(dest, "index.html"), "utf8");
    expect(indexHtml).toContain("/src/main.tsx");

    const viteConfig = await readFile(path.join(dest, "vite.config.ts"), "utf8");
    expect(viteConfig).toContain("@vitejs/plugin-react");
    expect(viteConfig).toContain("./index.html");

    const appSource = await readFile(path.join(dest, "src/App.tsx"), "utf8");
    expect(appSource).toContain("InteractiveVideo");
    expect(appSource).toContain("test-react-app");
  });

  it("writes a JavaScript React project when lang is js", async () => {
    const dest = await makeTempDir();
    const context: TemplateContext = {
      projectName: "test-react-js",
      wrapper: "react",
      lang: "js",
      backend: "none",
      corePackage: "@interactive-video-labs/core",
      coreVersion: "^0.1.0",
      pythonCoreVersion: ">=0.3.2,<0.4.0",
      backendVersion: ">=0.3.2,<0.4.0",
      wrapperPackage: "@interactive-video-labs/react",
      wrapperVersion: "^0.1.0",
      profileName: "local",
      backendUrl: "http://localhost:8000",
    };

    const written = await materializeWrapper(dest, context);
    expect(written).toContain("vite.config.js");
    expect(written).toContain("pnpm-workspace.yaml");
    expect(written).toContain("src/main.jsx");
    expect(written).toContain("src/App.jsx");
    expect(written).not.toContain("tsconfig.json");

    const pnpmWorkspace = await readFile(path.join(dest, "pnpm-workspace.yaml"), "utf8");
    expect(pnpmWorkspace).toContain("esbuild: true");

    const pkg = JSON.parse(await readFile(path.join(dest, "package.json"), "utf8"));
    expect(pkg.devDependencies.typescript).toBeUndefined();
  });
});

describe("getFrontendFiles", () => {
  it("supports react, vue, angular, svelte, and vanilla frontends", () => {
    const reactFiles = getFrontendFiles({
      projectName: "demo-react",
      frontend: "react",
      lang: "ts",
      backend: "fastapi",
    });
    expect(Object.keys(reactFiles)).toEqual(
      expect.arrayContaining([
        "index.html",
        "vite.config.ts",
        "tsconfig.json",
        "src/main.tsx",
        "src/App.tsx",
      ])
    );
    expect(reactFiles["src/App.tsx"]).toContain("http://localhost:8000");

    const vueFiles = getFrontendFiles({
      projectName: "demo-vue",
      frontend: "vue",
      lang: "ts",
      backend: "none",
    });
    expect(Object.keys(vueFiles)).toEqual(
      expect.arrayContaining([
        "index.html",
        "vite.config.ts",
        "tsconfig.json",
        "src/main.ts",
        "src/App.vue",
      ])
    );
    expect(vueFiles["src/App.vue"]).not.toContain("const apiBaseUrl");

    const angularFiles = getFrontendFiles({
      projectName: "demo-ng",
      frontend: "angular",
      lang: "ts",
      backend: "none",
    });
    expect(Object.keys(angularFiles)).toEqual(
      expect.arrayContaining([
        "index.html",
        "tsconfig.json",
        "src/main.ts",
        "src/app.component.ts",
      ])
    );
    expect(angularFiles["vite.config.ts"]).toBeUndefined();
    expect(angularFiles["pnpm-workspace.yaml"]).toBeUndefined();

    const npmReactFiles = getFrontendFiles({
      projectName: "demo-npm",
      frontend: "react",
      pm: "npm",
    });
    expect(npmReactFiles["pnpm-workspace.yaml"]).toBeUndefined();

    const svelteFiles = getFrontendFiles({
      projectName: "demo-svelte",
      frontend: "svelte",
      lang: "js",
      backend: "none",
    });
    expect(Object.keys(svelteFiles)).toEqual(
      expect.arrayContaining([
        "index.html",
        "vite.config.js",
        "src/main.js",
        "src/App.svelte",
      ])
    );
    expect(svelteFiles["tsconfig.json"]).toBeUndefined();

    const vanillaFiles = getFrontendFiles({
      projectName: "demo-vanilla",
    });
    expect(Object.keys(vanillaFiles)).toEqual(
      expect.arrayContaining([
        "index.html",
        "vite.config.ts",
        "tsconfig.json",
        "src/main.ts",
      ])
    );
    expect(vanillaFiles["src/main.ts"]).toContain("IVLabsPlayer");
  });
});

describe("getBaseFiles, getBackendFiles, and getDbFiles", () => {
  it("generates base workspace files and omits notes when hints are disabled", () => {
    const ctx = {
      projectName: "demo-app",
      wrapper: "react" as const,
      backend: "fastapi" as const,
      corePackage: "@interactive-video-labs/core",
      coreVersion: "^0.1.0",
      pythonCoreVersion: ">=0.3.2,<0.4.0",
      backendVersion: ">=0.3.2,<0.4.0",
      wrapperPackage: "@interactive-video-labs/react",
      wrapperVersion: "^0.1.0",
      profileName: "local",
      backendUrl: "http://localhost:8000",
    };

    const full = getBaseFiles(ctx);
    expect(full[".env.example"]).toContain("IVLABS_BACKEND_ADAPTER=fastapi");
    expect(full[".gitignore"]).toContain("node_modules/");
    expect(full[".ivlabs/README.md"]).toContain("demo-app Workspace Notes");

    const minimal = getBaseFiles(ctx, {
      includeBundleHint: false,
      includeSchemaHint: false,
    });
    expect(minimal[".ivlabs/README.md"]).toBeUndefined();
  });

  it("generates fastapi, flask, and empty backend file maps", () => {
    expect(getBackendFiles({ projectName: "demo", backend: "none" })).toEqual({});

    const fastapi = getBackendFiles({
      projectName: "demo-api",
      backend: "fastapi",
      backendUrl: "http://localhost:9000",
    });
    expect(Object.keys(fastapi)).toEqual([".gitignore", "app/__init__.py", "app/main.py"]);
    expect(fastapi["app/main.py"]).toContain("http://localhost:9000");

    const flask = getBackendFiles({
      projectName: "demo-flask",
      backend: "flask",
      backendUrl: "http://localhost:5000",
    });
    expect(Object.keys(flask)).toEqual([".gitignore", "app/__init__.py"]);
    expect(flask["app/__init__.py"]).toContain("http://localhost:5000");
  });

  it("generates sqlite, postgres, and empty db file maps", () => {
    expect(getDbFiles({ projectName: "demo", backend: "none", db: "sqlite" })).toEqual({});
    expect(getDbFiles({ projectName: "demo", backend: "fastapi", db: "none" })).toEqual({});

    const sqlite = getDbFiles({
      projectName: "demo-sqlite",
      backend: "fastapi",
      db: "sqlite",
    });
    expect(Object.keys(sqlite)).toEqual(["app/db.py", "db/README.md"]);

    const postgres = getDbFiles({
      projectName: "demo-pg",
      backend: "flask",
      db: "postgres",
    });
    expect(Object.keys(postgres)).toEqual([
      "app/db.py",
      "db/README.md",
      "db/docker-compose.yml",
    ]);
    expect(postgres["db/docker-compose.yml"]).toContain("demo-pg_pgdata");
  });
});
