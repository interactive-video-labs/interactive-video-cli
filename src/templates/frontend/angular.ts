import { DEMO_ASSETS } from "../../config/defaults";
import type { FrameworkFileMap, FrontendContext } from "./types";

function buildMain(): string {
  return [
    'import { bootstrapApplication } from "@angular/platform-browser";',
    'import { AppComponent } from "./app.component";',
    "",
    "bootstrapApplication(AppComponent).catch((err) => console.error(err));",
    "",
  ].join("\n");
}

function buildComponent(ctx: FrontendContext): string {
  const wrapperPkg = ctx.wrapperPkg ?? "@interactive-video-labs/angular";
  const backendLine = ctx.apiBaseUrl
    ? `          Backend API: <code>${ctx.apiBaseUrl}</code> · Sync:`
    : "          Sync:";

  return [
    'import { CommonModule } from "@angular/common";',
    'import { Component } from "@angular/core";',
    "import {",
    "  LocalStorageDecisionAdapter,",
    "  type CuePoint,",
    "  type LiveSyncEvent,",
    "  type LiveSyncStatus,",
    `} from "${ctx.corePackage}";`,
    `import { InteractiveVideoComponent } from "${wrapperPkg}";`,
    "",
    "@Component({",
    '  selector: "app-root",',
    "  standalone: true,",
    "  imports: [CommonModule, InteractiveVideoComponent],",
    "  template: `",
    '    <main style="max-width: 960px; margin: 2rem auto; padding: 0 1rem">',
    '      <header style="margin-bottom: 1rem">',
    `        <h1>${ctx.projectName}</h1>`,
    '        <p style="opacity: 0.75">',
    backendLine,
    "          <strong>{{ syncStatus }}</strong> · Last: <code>{{ lastEvent }}</code>",
    "        </p>",
    "      </header>",
    "",
    "      <iv-interactive-video",
    '        [videoUrl]="videoUrl"',
    '        [cues]="cues"',
    '        [decisionAdapter]="decisionAdapter"',
    '        (analyticsEvent)="onAnalyticsEvent($event)"',
    '        (liveSyncEvent)="onLiveSyncEvent($event)"',
    '        (liveSyncStatusChange)="onLiveSyncStatus($event)"',
    "      />",
    "    </main>",
    "  `,",
    "})",
    "export class AppComponent {",
    `  readonly videoUrl = "${DEMO_ASSETS.mainLessonUrl}";`,
    "  readonly decisionAdapter = new LocalStorageDecisionAdapter();",
    "",
    '  syncStatus: LiveSyncStatus = "disconnected";',
    '  lastEvent = "none";',
    "",
    "  readonly cues: CuePoint[] = [",
    "    {",
    '      id: "intro-branch",',
    "      time: 8,",
    '      segmentId: "seg-intro",',
    '      label: "Choose depth",',
    '      interactionType: "choice-video-segment-change",',
    '      prompt: "Select your learning path",',
    "      options: [",
    '        { id: "opt-overview", label: "Overview", targetSegmentId: "seg-overview" },',
    '        { id: "opt-deep-dive", label: "Deep Dive", targetSegmentId: "seg-deep-dive" },',
    "      ],",
    "    },",
    "  ];",
    "",
    "  onAnalyticsEvent(event: { type?: string; cueId?: string }): void {",
    '    this.lastEvent = `${event?.type ?? "analytics"}:${event?.cueId ?? ""}`;',
    "  }",
    "",
    "  onLiveSyncEvent(event: LiveSyncEvent): void {",
    "    this.lastEvent = `live:${event.type}`;",
    "  }",
    "",
    "  onLiveSyncStatus(status: LiveSyncStatus): void {",
    "    this.syncStatus = status;",
    "  }",
    "}",
    "",
  ].join("\n");
}

export function getAngularFiles(ctx: FrontendContext): FrameworkFileMap {
  return {
    "main.ts": buildMain(),
    "app.component.ts": buildComponent(ctx),
  };
}
