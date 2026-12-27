import { DEMO_ASSETS } from "../../config/defaults";
import type { FrameworkFileMap, FrontendContext } from "./types";

function buildMain(): string {
  return [
    'import { createApp } from "vue";',
    'import App from "./App.vue";',
    "",
    'createApp(App).mount("#app");',
    "",
  ].join("\n");
}

function buildApp(ctx: FrontendContext): string {
  const wrapperPkg = ctx.wrapperPkg ?? "@interactive-video-labs/vue";
  const scriptTag = ctx.isTs ? '<script setup lang="ts">' : "<script setup>";
  const coreImports = ctx.isTs
    ? [
        "  LocalStorageDecisionAdapter,",
        "  type CuePoint,",
        "  type LiveSyncEvent,",
        "  type LiveSyncStatus,",
      ]
    : ["  LocalStorageDecisionAdapter,"];

  const syncStatusRef = ctx.isTs
    ? 'const syncStatus = ref<LiveSyncStatus>("disconnected");'
    : 'const syncStatus = ref("disconnected");';
  const lastEventRef = ctx.isTs
    ? 'const lastEvent = ref<string>("none");'
    : 'const lastEvent = ref("none");';
  const cuesRef = ctx.isTs
    ? "const cues = ref<CuePoint[]>(["
    : "const cues = ref([";
  const analyticsFn = ctx.isTs
    ? "function handleAnalyticsEvent(event: { type?: string; cueId?: string }): void {"
    : "function handleAnalyticsEvent(event) {";
  const liveSyncFn = ctx.isTs
    ? "function handleLiveSyncEvent(event: LiveSyncEvent): void {"
    : "function handleLiveSyncEvent(event) {";
  const statusFn = ctx.isTs
    ? "function handleLiveSyncStatus(status: LiveSyncStatus): void {"
    : "function handleLiveSyncStatus(status) {";

  const backendLine = ctx.apiBaseUrl
    ? "        Backend API: <code>{{ apiBaseUrl }}</code> · Sync: <strong>{{ syncStatus }}</strong> · Last:"
    : "        Sync: <strong>{{ syncStatus }}</strong> · Last:";

  return [
    scriptTag,
    'import { ref } from "vue";',
    "import {",
    ...coreImports,
    `} from "${ctx.corePackage}";`,
    `import InteractiveVideo from "${wrapperPkg}";`,
    `import "${ctx.corePackage}/dist/style.css";`,
    "",
    `const projectName = "${ctx.projectName}";`,
    ...(ctx.apiBaseUrl ? [`const apiBaseUrl = "${ctx.apiBaseUrl}";`] : []),
    "",
    `const videoUrl = ref("${DEMO_ASSETS.mainLessonUrl}");`,
    syncStatusRef,
    lastEventRef,
    "const decisionAdapter = new LocalStorageDecisionAdapter();",
    "",
    cuesRef,
    "  {",
    '    id: "intro-branch",',
    "    time: 8,",
    '    segmentId: "seg-intro",',
    '    label: "Choose depth",',
    '    interactionType: "choice-video-segment-change",',
    '    prompt: "Select your learning path",',
    "    options: [",
    '      { id: "opt-overview", label: "Overview", targetSegmentId: "seg-overview" },',
    '      { id: "opt-deep-dive", label: "Deep Dive", targetSegmentId: "seg-deep-dive" },',
    "    ],",
    "  },",
    "]);",
    "",
    analyticsFn,
    '  lastEvent.value = `${event.type ?? "analytics"}:${event.cueId ?? ""}`;',
    "}",
    "",
    liveSyncFn,
    "  lastEvent.value = `live:${event.type}`;",
    "}",
    "",
    statusFn,
    "  syncStatus.value = status;",
    "}",
    "</script>",
    "",
    "<template>",
    '  <main style="max-width: 960px; margin: 2rem auto; padding: 0 1rem">',
    '    <header style="margin-bottom: 1rem">',
    "      <h1>{{ projectName }}</h1>",
    '      <p style="opacity: 0.75">',
    backendLine,
    "        <code>{{ lastEvent }}</code>",
    "      </p>",
    "    </header>",
    "",
    "    <InteractiveVideo",
    '      :video-url="videoUrl"',
    '      :cues="cues"',
    '      :decision-adapter="decisionAdapter"',
    '      :on-analytics-event="handleAnalyticsEvent"',
    '      :on-live-sync-event="handleLiveSyncEvent"',
    '      :on-live-sync-status="handleLiveSyncStatus"',
    "    />",
    "  </main>",
    "</template>",
    "",
  ].join("\n");
}

export function getVueFiles(ctx: FrontendContext): FrameworkFileMap {
  return {
    [`main.${ctx.ext}`]: buildMain(),
    "App.vue": buildApp(ctx),
  };
}
