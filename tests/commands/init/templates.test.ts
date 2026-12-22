import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { materializeBackend } from "../../../src/commands/init/templates.js";
import type { TemplateContext } from "../../../src/commands/init/types.js";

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
      expect(manifest).toContain(
        'interactive-video-labs-core = ">=0.3.2,<0.4.0"'
      );
      expect(manifest).toContain(
        backend === "fastapi"
          ? 'interactive-video-labs-fastapi = ">=0.3.2,<0.4.0"'
          : 'interactive-video-labs-flask = ">=0.1.3,<0.2.0"'
      );
      expect(manifest).not.toContain("{{pythonCoreVersion}}");
      expect(manifest).not.toContain("{{backendVersion}}");
    }
  );
});
