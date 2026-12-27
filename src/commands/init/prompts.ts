import path from "node:path";
import {
  DEFAULT_BACKEND_URL,
  DEFAULT_PROFILE_NAME,
  type BackendKind,
  type LangKind,
  type WrapperKind,
} from "../../config/index";
import { detectPackageManager, type PackageManager } from "../../utils/packageManager";
import { createPrompter } from "../../utils/prompts";
import type { PythonTool } from "../../utils/pythonInstaller";
import {
  BACKEND_CHOICES,
  LANG_CHOICES,
  PACKAGE_MANAGER_CHOICES,
  WRAPPER_CHOICES,
  type InitOptions,
} from "./types";

const PYTHON_TOOL_CHOICES = [
  { value: "uv", label: "uv", hint: "Fast Python resolver & installer" },
  { value: "pip", label: "pip", hint: "Standard python -m pip workflow" },
  { value: "poetry", label: "poetry", hint: "pyproject.toml / poetry.lock workflow" },
] as const satisfies ReadonlyArray<{ value: PythonTool; label: string; hint: string }>;

export interface InitAnswers {
  resolvedDir: string;
  wrapper: WrapperKind;
  lang: LangKind;
  backend: BackendKind;
  profileName: string;
  backendUrl: string | undefined;
  writeStarterBundle: boolean;
  writeSchema: boolean;
  writeTemplates: boolean;
  shouldInstall: boolean;
  pm: PackageManager | undefined;
  shouldInstallPython: boolean;
  pyTool: PythonTool | undefined;
  isInteractive: boolean;
}

export async function collectInitAnswers(
  targetDir: string | undefined,
  opts: InitOptions
): Promise<InitAnswers> {
  const isInteractive = !opts.yes && opts.interactive !== false;
  const prompter = createPrompter(!isInteractive);

  try {
    const resolvedDir =
      targetDir ??
      (await prompter.askText("Project directory", {
        defaultValue: ".",
        required: true,
      }));

    const wrapper =
      opts.wrapper ??
      (await prompter.askChoice("Select frontend wrapper", WRAPPER_CHOICES, "react"));

    const lang: LangKind =
      opts.lang ??
      (wrapper === "angular"
        ? "ts"
        : await prompter.askChoice("Select frontend language", LANG_CHOICES, "ts"));

    const backend =
      opts.backend ??
      (await prompter.askChoice("Select Python backend adapter", BACKEND_CHOICES, "none"));

    let profileName: string;
    let backendUrl: string | undefined;

    if (backend === "none") {
      profileName = opts.profile ?? DEFAULT_PROFILE_NAME;
      backendUrl = opts.backendUrl;
    } else {
      profileName =
        opts.profile ??
        (await prompter.askText("Backend profile name", {
          defaultValue: DEFAULT_PROFILE_NAME,
          required: true,
        }));

      backendUrl =
        opts.backendUrl ??
        (await prompter.askText("Backend base URL", {
          defaultValue: DEFAULT_BACKEND_URL,
          required: true,
        }));
    }

    const writeStarterBundle =
      opts.starterBundle ??
      (await prompter.askConfirm("Create starter lesson bundle (bundle.json)?", true));

    const writeSchema =
      opts.writeSchema ??
      (await prompter.askConfirm("Write JSON Schema file (ivlabs.schema.json)?", true));

    const writeTemplates =
      opts.writeTemplates ??
      (await prompter.askConfirm("Scaffold wrapper & backend starter templates?", true));

    const shouldInstall =
      opts.install ??
      (await prompter.askConfirm("Install dependencies now?", true));

    let pm: PackageManager | undefined = opts.pm;
    if (shouldInstall && !pm) {
      const candidateDest = path.resolve(process.cwd(), resolvedDir);
      const detectedPm = await detectPackageManager(candidateDest);
      pm = await prompter.askChoice(
        "Select package manager",
        PACKAGE_MANAGER_CHOICES,
        detectedPm
      );
    }

    let shouldInstallPython = false;
    let pyTool: PythonTool | undefined = opts.pyTool;

    if (backend !== "none") {
      shouldInstallPython =
        opts.pythonInstall ??
        (await prompter.askConfirm("Install Python backend dependencies now?", false));

      if (shouldInstallPython && !pyTool) {
        pyTool = await prompter.askChoice(
          "Select Python installer",
          PYTHON_TOOL_CHOICES,
          "pip"
        );
      }
    }

    return {
      resolvedDir,
      wrapper,
      lang,
      backend,
      profileName,
      backendUrl,
      writeStarterBundle,
      writeSchema,
      writeTemplates,
      shouldInstall,
      pm,
      shouldInstallPython,
      pyTool,
      isInteractive,
    };
  } finally {
    prompter.close();
  }
}