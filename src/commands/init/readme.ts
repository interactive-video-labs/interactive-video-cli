import type { BackendKind, WrapperKind } from "../../config/ivlabsConfig.js";
import type { PackageManager } from "../../utils/packageManager.js";
import type { InitOptions as CliInitOptions } from "./types.js";

export type ReadmeLang = "ts" | "js";

/**
 * Shape of options from the archived `ivlabs-create` scaffolder.
 */
export interface LegacyInitOptions {
  projectName?: string;
  frontend?: WrapperKind | string;
  lang?: ReadmeLang | string;
  backend?: BackendKind | string;
  pm?: PackageManager | string;
  profile?: string;
  backendUrl?: string;
  starterBundle?: boolean;
  writeSchema?: boolean;
}

export interface ReadmeFileOptions {
  projectName: string;
  wrapper: WrapperKind;
  lang: ReadmeLang;
  backend: BackendKind;
  pm: PackageManager;
  profileName: string;
  backendUrl: string;
  wrapperDir: string;
  backendDir: string;
  hasStarterBundle: boolean;
  hasSchema: boolean;
}

const VALID_WRAPPERS: readonly WrapperKind[] = [
  "react",
  "vue",
  "angular",
  "svelte",
];

const VALID_BACKENDS: readonly BackendKind[] = [
  "none",
  "fastapi",
  "flask",
];

const VALID_PMS: readonly PackageManager[] = ["pnpm", "npm", "yarn"];

function normalizeWrapper(value: unknown): WrapperKind {
  if (typeof value === "string") {
    const normalized = value
      .toLowerCase()
      .replace(/^@interactive-video-labs\//, "");
    if ((VALID_WRAPPERS as readonly string[]).includes(normalized)) {
      return normalized as WrapperKind;
    }
  }
  return "react";
}

function normalizeBackend(value: unknown): BackendKind {
  if (typeof value === "string") {
    const normalized = value
      .toLowerCase()
      .replace(/^interactive-video-labs-/, "");
    if ((VALID_BACKENDS as readonly string[]).includes(normalized)) {
      return normalized as BackendKind;
    }
  }
  return "none";
}

function normalizePm(value: unknown): PackageManager {
  if (typeof value === "string" && (VALID_PMS as readonly string[]).includes(value)) {
    return value as PackageManager;
  }
  return "pnpm";
}

function normalizeLang(value: unknown): ReadmeLang {
  return value === "js" ? "js" : "ts";
}

/**
 * Maps legacy `ivlabs-create` InitOptions (and optional CLI overrides) into ReadmeFileOptions.
 */
export function legacyInitOptionsToReadmeOptions(
  legacy: LegacyInitOptions,
  overrides: Partial<CliInitOptions> & {
    projectName?: string;
    wrapperDir?: string;
    backendDir?: string;
  } = {}
): ReadmeFileOptions {
  const wrapper = normalizeWrapper(overrides.wrapper ?? legacy.frontend);
  const backend = normalizeBackend(overrides.backend ?? legacy.backend);
  const pm = normalizePm(overrides.pm ?? legacy.pm);
  const lang = normalizeLang(legacy.lang);

  return {
    projectName: overrides.projectName ?? legacy.projectName ?? "ivlabs-project",
    wrapper,
    lang,
    backend,
    pm,
    profileName: overrides.profile ?? legacy.profile ?? "local",
    backendUrl:
      overrides.backendUrl ?? legacy.backendUrl ?? "http://localhost:8000",
    wrapperDir: overrides.wrapperDir ?? "frontend",
    backendDir: overrides.backendDir ?? "server",
    hasStarterBundle:
      overrides.starterBundle ?? legacy.starterBundle ?? true,
    hasSchema: overrides.writeSchema ?? legacy.writeSchema ?? true,
  };
}

export function getReadmeFile(options: ReadmeFileOptions): string {
  const {
    projectName,
    wrapper,
    lang,
    backend,
    pm,
    profileName,
    backendUrl,
    wrapperDir,
    backendDir,
    hasStarterBundle,
    hasSchema,
  } = options;

  const lines = [
    `# ${projectName}`,
    "",
    `Scaffolded with **ivlabs init** (\`@interactive-video-labs/cli\`, migrated from archived \`ivlabs-create\`) using **${wrapper}** (${lang}) and backend **${backend}** (profile: \`${profileName}\`).`,
    "",
    "## Setup",
    "",
    "```bash",
    "cp .env.example .env",
    `${pm} install`,
    "```",
    "",
    "### Frontend",
    "",
    "```bash",
    `cd ${wrapperDir}`,
    `${pm} run dev`,
    "```",
  ];

  if (backend !== "none") {
    const runHint =
      backend === "fastapi"
        ? "uvicorn app.main:app --reload"
        : "flask --app app run --debug";

    lines.push(
      "",
      "### Backend",
      "",
      "```bash",
      `cd ${backendDir}`,
      `# ${runHint}`,
      "```",
      "",
      `Configured backend URL: \`${backendUrl}\``
    );
  }

  const artifacts = [
    "- `ivlabs.config.json` — CLI profiles and sync configuration",
    hasStarterBundle ? "- `bundle.json` — starter interactive lesson bundle" : null,
    hasSchema ? "- `ivlabs.schema.json` — JSON Schema for bundle validation" : null,
  ].filter((item): item is string => item !== null);

  lines.push(
    "",
    "## CLI Workflow",
    "",
    "```bash",
    "ivlabs doctor",
    "ivlabs bundle validate bundle.json",
    `ivlabs sync status --profile ${profileName}`,
    "```",
    "",
    "## Generated Artifacts",
    "",
    ...artifacts
  );

  return `${lines.join("\n")}\n`;
}

export function getReadmeFromLegacyInit(
  legacy: LegacyInitOptions,
  overrides?: Partial<CliInitOptions> & {
    projectName?: string;
    wrapperDir?: string;
    backendDir?: string;
  }
): string {
  return getReadmeFile(legacyInitOptionsToReadmeOptions(legacy, overrides));
}