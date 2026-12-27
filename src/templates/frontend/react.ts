import { DEMO_ASSETS } from "../../config/defaults";
import type { FrameworkFileMap, FrontendContext } from "./types";

function buildMain(ctx: FrontendContext): string {
  const nonNull = ctx.isTs ? "!" : "";
  return [
    'import { StrictMode } from "react";',
    'import { createRoot } from "react-dom/client";',
    'import App from "./App";',
    "",
    `createRoot(document.getElementById("root")${nonNull}).render(`,
    "  <StrictMode>",
    "    <App />",
    "  </StrictMode>",
    ");",
    "",
  ].join("\n");
}

function buildApp(ctx: FrontendContext): string {
  const wrapperPkg = ctx.wrapperPkg ?? "@interactive-video-labs/react";
  const coreImports = ctx.isTs
    ? [
        "  LocalStorageDecisionAdapter,",
        "  type CuePoint,",
        "  type LiveSyncEvent,",
        "  type LiveSyncStatus,",
      ]
    : ["  LocalStorageDecisionAdapter,"];

  const cuesDecl = ctx.isTs
    ? "const SAMPLE_CUES: CuePoint[] = ["
    : "const SAMPLE_CUES = [";
  const syncState = ctx.isTs
    ? '  const [syncStatus, setSyncStatus] = useState<LiveSyncStatus>("disconnected");'
    : '  const [syncStatus, setSyncStatus] = useState("disconnected");';
  const lastEventState = ctx.isTs
    ? '  const [lastEvent, setLastEvent] = useState<string>("none");'
    : '  const [lastEvent, setLastEvent] = useState("none");';
  const analyticsHandler = ctx.isTs
    ? "  const handleAnalyticsEvent = (event: { type?: string; cueId?: string }) => {"
    : "  const handleAnalyticsEvent = (event) => {";
  const liveSyncHandler = ctx.isTs
    ? "  const handleLiveSyncEvent = (event: LiveSyncEvent) => {"
    : "  const handleLiveSyncEvent = (event) => {";

  const backendMeta = ctx.apiBaseUrl
    ? `          Backend API: <code>${ctx.apiBaseUrl}</code> · Sync: <strong>{syncStatus}</strong> · Last:{" "}`
    : `          Sync: <strong>{syncStatus}</strong> · Last:{" "}`;

  return [
    'import { useMemo, useState } from "react";',
    "import {",
    ...coreImports,
    `} from "${ctx.corePackage}";`,
    `import { InteractiveVideo } from "${wrapperPkg}";`,
    "",
    cuesDecl,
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
    "];",
    "",
    "export function App() {",
    syncState,
    lastEventState,
    "",
    "  const decisionAdapter = useMemo(() => new LocalStorageDecisionAdapter(), []);",
    "",
    analyticsHandler,
    '    setLastEvent(`${event.type ?? "analytics"}:${event.cueId ?? ""}`);',
    "  };",
    "",
    liveSyncHandler,
    "    setLastEvent(`live:${event.type}`);",
    "  };",
    "",
    "  return (",
    '    <main style={{ maxWidth: 960, margin: "2rem auto", padding: "0 1rem" }}>',
    '      <header style={{ marginBottom: "1rem" }}>',
    `        <h1>${ctx.projectName}</h1>`,
    "        <p style={{ opacity: 0.75 }}>",
    backendMeta,
    "          <code>{lastEvent}</code>",
    "        </p>",
    "      </header>",
    "",
    "      <InteractiveVideo",
    `        videoUrl="${DEMO_ASSETS.mainLessonUrl}"`,
    "        cues={SAMPLE_CUES}",
    "        decisionAdapter={decisionAdapter}",
    "        onAnalyticsEvent={handleAnalyticsEvent}",
    "        onLiveSyncEvent={handleLiveSyncEvent}",
    "        onLiveSyncStatus={setSyncStatus}",
    "      />",
    "    </main>",
    "  );",
    "}",
    "",
    "export default App;",
    "",
  ].join("\n");
}

export function getReactFiles(ctx: FrontendContext): FrameworkFileMap {
  const jsxExt = ctx.isTs ? "tsx" : "jsx";
  return {
    [`main.${jsxExt}`]: buildMain(ctx),
    [`App.${jsxExt}`]: buildApp(ctx),
  };
}
