import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { materializeBackend, materializeWrapper } from "../../../src/commands/init/templates";
import type { TemplateContext } from "../../../src/commands/init/types";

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
  });
});
