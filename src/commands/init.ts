import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_IVLABS_CONFIG } from "../config/ivlabsConfig.js";
import { buildLessonBundleJsonSchema } from "../schema/lessonBundle.js";
import { createStarterBundle } from "./init/bundle.js";
import { runInitInstallers } from "./init/installers.js";
import { collectInitAnswers } from "./init/prompts.js";
import { materializeBackend, materializeWrapper } from "./init/templates.js";
import { WRAPPER_PACKAGES, type InitOptions, type TemplateContext } from "./init/types.js";

export type { InitOptions } from "./init/types.js";

export async function runInit(targetDir: string | undefined, opts: InitOptions = {}) {
  const answers = await collectInitAnswers(targetDir, opts);
  const {
    resolvedDir,
    wrapper,
    backend,
    profileName,
    backendUrl,
    writeStarterBundle,
    writeSchema,
    writeTemplates,
    shouldInstall,
    shouldInstallPython,
    pm,
    pyTool,
    isInteractive,
  } = answers;

  const dest = path.resolve(process.cwd(), resolvedDir);
  await mkdir(dest, { recursive: true });

  const resolvedBackendUrl = backendUrl ?? "http://localhost:8000";
  const ctx: TemplateContext = {
    projectName: path.basename(dest) || "ivlabs-project",
    wrapper,
    backend,
    corePackage: DEFAULT_IVLABS_CONFIG.corePackage,
    coreVersion: "^0.1.0",
    pythonCoreVersion: ">=0.3.2,<0.4.0",
    backendVersion: backend === "flask" ? ">=0.1.3,<0.2.0" : ">=0.3.2,<0.4.0",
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

  const { installResult, pythonInstallResult } = await runInitInstallers({
    dest,
    backend,
    shouldInstall,
    pm,
    shouldInstallPython,
    pyTool,
    isInteractive,
    opts,
  });

  const result = {
    status: "initialized",
    directory: dest,
    files: writtenFiles,
    ...config,
    shouldInstall,
    ...(installResult ? { install: installResult } : {}),
    pythonInstall: pythonInstallResult,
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
    if (pythonInstallResult) {
      const mode = pythonInstallResult.dryRun ? " (dry-run)" : "";
      console.log(
        `Python dependencies (${pythonInstallResult.environment}): ${pythonInstallResult.command} ${pythonInstallResult.args.join(" ")}${mode}`
      );
    }
  }

  return result;
}