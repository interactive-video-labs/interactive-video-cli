import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createPrompter } from "../utils/prompts.js";
import { DEFAULT_IVLABS_CONFIG, type BackendKind, type WrapperKind } from "../config/ivlabsConfig.js";
import { buildLessonBundleJsonSchema, type LessonBundle } from "../schema/lessonBundle.js";

export interface InitOptions {
  wrapper?: WrapperKind;
  backend?: BackendKind;
  profile?: string;
  backendUrl?: string;
  starterBundle?: boolean;
  writeSchema?: boolean;
  interactive?: boolean;
  yes?: boolean;
  json?: boolean;
}

const WRAPPER_CHOICES = [
  { value: "react", label: "React", hint: "@interactive-video-labs/react" },
  { value: "vue", label: "Vue 3", hint: "@interactive-video-labs/vue" },
  { value: "angular", label: "Angular 15+", hint: "@interactive-video-labs/angular" },
  { value: "svelte", label: "Svelte / SvelteKit", hint: "@interactive-video-labs/svelte" },
] as const satisfies ReadonlyArray<{ value: WrapperKind; label: string; hint: string }>;

const BACKEND_CHOICES = [
  { value: "none", label: "None", hint: "Frontend-only bundle" },
  { value: "fastapi", label: "FastAPI", hint: "interactive-video-labs-fastapi" },
  { value: "flask", label: "Flask", hint: "interactive-video-labs-flask" },
] as const satisfies ReadonlyArray<{ value: BackendKind; label: string; hint: string }>;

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
  } finally {
    prompter.close();
  }

  const dest = path.resolve(process.cwd(), resolvedDir);
  await mkdir(dest, { recursive: true });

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

  const result = {
    status: "initialized",
    directory: dest,
    files: writtenFiles,
    ...config,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    console.log(
      `Initialized Interactive Video Labs config in ${dest} (${wrapper} / ${backend}, profile: ${profileName})`
    );
    console.log(`Generated: ${writtenFiles.join(", ")}`);
  }

  return result;
}