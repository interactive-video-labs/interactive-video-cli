import { DEFAULT_BUNDLE_VERSION, DEMO_ASSETS } from "../../config/defaults";
import type { LessonBundle } from "../../schema/lessonBundle";

export function createStarterBundle(): LessonBundle {
  return {
    version: DEFAULT_BUNDLE_VERSION,
    entrySegmentId: "intro",
    segments: [
      {
        id: "intro",
        title: "Introduction",
        videoUrl: DEMO_ASSETS.starterIntroUrl,
        duration: 60,
        isEntry: true,
        nextSegmentId: "outro",
      },
      {
        id: "outro",
        title: "Summary",
        videoUrl: DEMO_ASSETS.starterOutroUrl,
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