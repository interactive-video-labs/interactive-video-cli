import type { LessonBundle } from "../../schema/lessonBundle.js";

export function createStarterBundle(): LessonBundle {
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