import { DEMO_ASSETS } from "../../config/defaults";
import type { FrameworkFileMap, FrontendContext } from "./types";

function buildMain(ctx: FrontendContext): string {
  const coreImports = ctx.isTs
    ? [
        "  IVLabsPlayer,",
        "  LocalStorageDecisionAdapter,",
        "  type CuePoint,",
      ]
    : ["  IVLabsPlayer,", "  LocalStorageDecisionAdapter,"];

  const cuesDecl = ctx.isTs
    ? "const SAMPLE_CUES: CuePoint[] = ["
    : "const SAMPLE_CUES = [";
  const statusInfo = ctx.apiBaseUrl
    ? `Backend API: <code>${ctx.apiBaseUrl}</code>`
    : "Standalone interactive video player";

  return [
    "import {",
    ...coreImports,
    `} from "${ctx.corePackage}";`,
    `import "${ctx.corePackage}/dist/style.css";`,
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
    'const mount = document.getElementById("app");',
    "if (mount) {",
    "  mount.innerHTML = `",
    '    <main style="max-width: 960px; margin: 2rem auto; padding: 0 1rem">',
    '      <header style="margin-bottom: 1rem">',
    `        <h1>${ctx.projectName}</h1>`,
    `        <p style="opacity: 0.75">${statusInfo}</p>`,
    "      </header>",
    '      <div id="ivlabs-player"></div>',
    "    </main>",
    "  `;",
    "",
    '  const playerTarget = document.getElementById("ivlabs-player");',
    "  if (playerTarget) {",
    "    const decisionAdapter = new LocalStorageDecisionAdapter();",
    "    new IVLabsPlayer({",
    "      container: playerTarget,",
    `      videoUrl: "${DEMO_ASSETS.mainLessonUrl}",`,
    "      cues: SAMPLE_CUES,",
    "      decisionAdapter,",
    "    });",
    "  }",
    "}",
    "",
  ].join("\n");
}

export function getVanillaFiles(ctx: FrontendContext): FrameworkFileMap {
  return {
    [`main.${ctx.ext}`]: buildMain(ctx),
  };
}
