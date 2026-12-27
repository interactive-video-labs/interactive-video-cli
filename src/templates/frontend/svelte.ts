import type { FrameworkFileMap, FrontendContext } from "./types";

function buildMain(ctx: FrontendContext): string {
  const nonNull = ctx.isTs ? "!" : "";
  return [
    'import App from "./App.svelte";',
    "",
    "const app = new App({",
    `  target: document.getElementById("app")${nonNull},`,
    "});",
    "",
    "export default app;",
    "",
  ].join("\n");
}

function buildApp(ctx: FrontendContext): string {
  const wrapperPkg = ctx.wrapperPkg ?? "@interactive-video-labs/svelte";
  const scriptTag = ctx.isTs ? '<script lang="ts">' : "<script>";
  const wrapperImport = ctx.isTs
    ? `  import InteractiveVideo, { type InteractiveVideoProps } from "${wrapperPkg}";`
    : `  import InteractiveVideo from "${wrapperPkg}";`;
  const cuesDecl = ctx.isTs
    ? '  const cues: InteractiveVideoProps["cues"] = ['
    : "  const cues = [";
  const optionsDecl = ctx.isTs
    ? "  const playerOptions: InteractiveVideoProps = {"
    : "  const playerOptions = {";
  const analyticsOpt = ctx.isTs
    ? "    onAnalyticsEvent: (event: string, payload?: unknown) => {"
    : "    onAnalyticsEvent: (event, payload) => {";
  const analyticsHandler = ctx.isTs
    ? "  function handleAnalyticsEvent(event: CustomEvent<{ event?: string; payload?: unknown }>): void {"
    : "  function handleAnalyticsEvent(event) {";

  const backendMeta = ctx.apiBaseUrl
    ? "      Backend API: <code>{apiBaseUrl}</code> · Last event: <code>{lastEvent}</code>"
    : "      Last event: <code>{lastEvent}</code>";

  return [
    scriptTag,
    '  import { onMount } from "svelte";',
    wrapperImport,
    `  import "${ctx.corePackage}/dist/style.css";`,
    "",
    `  const projectName = "${ctx.projectName}";`,
    ...(ctx.apiBaseUrl ? [`  const apiBaseUrl = "${ctx.apiBaseUrl}";`] : []),
    "",
    '  let lastEvent = "none";',
    '  let lastPayloadPreview = "";',
    "",
    cuesDecl,
    "    {",
    '      id: "intro-branch",',
    "      time: 8,",
    '      label: "Choose depth",',
    "      payload: {",
    "        interaction: {",
    '          type: "choice-video-segment-change",',
    '          title: "Choose your path",',
    '          description: "Select a video segment to jump to.",',
    '          question: "Which path would you like to explore?",',
    "          options: [",
    "            {",
    '              level: "Overview",',
    '              video: "https://interactive-video-labs.github.io/assets/main-lesson.mp4",',
    "            },",
    "            {",
    '              level: "Deep Dive",',
    '              video: "https://interactive-video-labs.github.io/assets/sample-interaction-2.mp4",',
    "            },",
    "          ],",
    "        },",
    "      },",
    "    },",
    "  ];",
    "",
    optionsDecl,
    '    videoUrl: "https://interactive-video-labs.github.io/assets/main-lesson.mp4",',
    "    autoplay: false,",
    '    locale: "en",',
    "    cues,",
    "    translations: {",
    "      en: {",
    '        "Choose your path": "Choose your path",',
    '        "Select a video segment to jump to.": "Select a video segment to jump to.",',
    "      },",
    "    },",
    analyticsOpt,
    "      lastEvent = event;",
    '      lastPayloadPreview = payload ? JSON.stringify(payload) : "";',
    "    },",
    "  };",
    "",
    analyticsHandler,
    "    if (event.detail?.event) {",
    "      lastEvent = event.detail.event;",
    '      lastPayloadPreview = event.detail.payload ? JSON.stringify(event.detail.payload) : "";',
    "    }",
    "  }",
    "",
    ...(ctx.apiBaseUrl
      ? [
          "  onMount(() => {",
          "    // Keep apiBaseUrl referenced for sync/profile diagnostics in dev builds.",
          "    void apiBaseUrl;",
          "  });",
        ]
      : ["  onMount(() => {});"]),
    "</script>",
    "",
    '<main style="max-width: 960px; margin: 2rem auto; padding: 0 1rem">',
    '  <header style="margin-bottom: 1rem">',
    "    <h1>{projectName}</h1>",
    '    <p style="opacity: 0.75">',
    backendMeta,
    "    </p>",
    "    {#if lastPayloadPreview}",
    '      <pre style="font-size: 0.8rem; overflow: auto">{lastPayloadPreview}</pre>',
    "    {/if}",
    "  </header>",
    "",
    "  <div",
    "    use:InteractiveVideo={playerOptions}",
    "    on:analyticsEvent={handleAnalyticsEvent}",
    "  />",
    "</main>",
    "",
  ].join("\n");
}

export function getSvelteFiles(ctx: FrontendContext): FrameworkFileMap {
  return {
    [`main.${ctx.ext}`]: buildMain(ctx),
    "App.svelte": buildApp(ctx),
  };
}
