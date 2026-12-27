import { describe, expect, it } from "vitest";
import {
  buildLessonBundleJsonSchema,
  ChoiceOptionSchema,
  CuePointSchema,
  EDITOR_ONLY_BUNDLE_KEYS,
  InteractionTypeSchema,
  LessonBundleSchema,
  normalizeAndParseLessonBundle,
  RawEditorBundleSchema,
  TranslationDictionarySchema,
  VideoSegmentSchema,
} from "../../src/schema/lessonBundle.js";

describe("lessonBundle schema & normalization", () => {
  describe("schemas", () => {
    it("validates InteractionTypeSchema enum values", () => {
      expect(InteractionTypeSchema.parse("choice-video-segment-change")).toBe(
        "choice-video-segment-change"
      );
      expect(InteractionTypeSchema.parse("choice")).toBe("choice");
      expect(InteractionTypeSchema.parse("text")).toBe("text");
      expect(() => InteractionTypeSchema.parse("invalid")).toThrow();
    });

    it("accepts custom string interactionType on CuePointSchema via union", () => {
      const cue = CuePointSchema.parse({
        id: "cue-custom",
        time: 12.5,
        segmentId: "seg-1",
        interactionType: "quiz-poll",
        prompt: "Pick one",
      });
      expect(cue.interactionType).toBe("quiz-poll");
    });

    it("rejects negative cue time, non-positive segment duration, and empty bundle segments", () => {
      expect(() =>
        CuePointSchema.parse({
          id: "cue-bad",
          time: -0.1,
          segmentId: "seg-1",
          interactionType: "choice",
          prompt: "Bad time",
        })
      ).toThrow();

      expect(() =>
        VideoSegmentSchema.parse({
          id: "seg-bad",
          title: "Bad",
          videoUrl: "https://example.com/a.mp4",
          duration: 0,
        })
      ).toThrow();

      expect(() =>
        LessonBundleSchema.parse({
          entrySegmentId: "seg-1",
          segments: [],
          cues: [],
        })
      ).toThrow();
    });

    it("validates ChoiceOptionSchema and TranslationDictionarySchema", () => {
      expect(
        ChoiceOptionSchema.parse({
          id: "opt-a",
          label: "Branch A",
          targetSegmentId: "seg-2",
        }).targetSegmentId
      ).toBe("seg-2");

      const dict = TranslationDictionarySchema.parse({
        en: { "prompt.1": "Choose a path" },
        es: { "prompt.1": "Elige un camino" },
      });
      expect(dict.es["prompt.1"]).toBe("Elige un camino");
    });

    it("allows editor-only metadata on RawEditorBundleSchema", () => {
      const raw = RawEditorBundleSchema.parse({
        version: "0.1.0",
        entrySegmentId: "seg-1",
        segments: [{ id: "seg-1", title: "Intro", videoUrl: "" }],
        cues: [],
        nodePositions: { "seg-1": { x: 48, y: 112 } },
        selectionState: { active: true },
        selectedSegmentId: "seg-1",
        selectedCueId: "cue-1",
        playheadTime: 8.5,
      });
      expect(raw.playheadTime).toBe(8.5);
    });
  });

  describe("normalizeAndParseLessonBundle", () => {
    it("rejects non-object inputs (null, array, primitives)", () => {
      for (const bad of [null, undefined, [], "bundle", 42]) {
        expect(() => normalizeAndParseLessonBundle(bad)).toThrow(
          /Lesson bundle must be a JSON object/i
        );
      }
    });

    it("strips all EDITOR_ONLY_BUNDLE_KEYS and reports them in strippedEditorKeys", () => {
      const input: Record<string, unknown> = {
        version: "0.2.0",
        entrySegmentId: "seg-intro",
        segments: [
          { id: "seg-intro", title: "Intro", videoUrl: "https://example.com/intro.mp4" },
        ],
        cues: [],
      };
      for (const key of EDITOR_ONLY_BUNDLE_KEYS) {
        input[key] = key === "playheadTime" ? 10 : {};
      }

      const { bundle, strippedEditorKeys } = normalizeAndParseLessonBundle(input);

      expect(strippedEditorKeys).toEqual([...EDITOR_ONLY_BUNDLE_KEYS]);
      for (const key of EDITOR_ONLY_BUNDLE_KEYS) {
        expect(key in bundle).toBe(false);
      }
    });

    it("normalizes missing IDs, trims whitespace, sets isEntry, and defaults version/cues", () => {
      const { bundle, strippedEditorKeys } = normalizeAndParseLessonBundle({
        version: "  1.0.0  ",
        entrySegmentId: "  seg-2  ",
        segments: [
          { id: " ", videoUrl: "https://example.com/1.mp4" },
          { id: "  seg-2  ", title: "Second", videoUrl: "https://example.com/2.mp4" },
        ],
        cues: [
          {
            id: "  ",
            time: Number.NaN,
            segmentId: "",
            interactionType: "   ",
          },
        ],
        translations: { en: { greeting: "Hello" } },
      });

      expect(strippedEditorKeys).toEqual([]);
      expect(bundle.version).toBe("1.0.0");
      expect(bundle.entrySegmentId).toBe("seg-2");
      expect(bundle.segments[0]).toMatchObject({
        id: "segment-1",
        title: "segment-1",
        isEntry: false,
      });
      expect(bundle.segments[1]).toMatchObject({
        id: "seg-2",
        title: "Second",
        isEntry: true,
      });
      expect(bundle.cues[0]).toMatchObject({
        id: "cue-1",
        time: 0,
        segmentId: "seg-2",
        interactionType: "choice",
        prompt: "",
      });
      expect(bundle.translations).toEqual({ en: { greeting: "Hello" } });
    });

    it("falls back to first normalized segment id when entrySegmentId is omitted", () => {
      const { bundle } = normalizeAndParseLessonBundle({
        segments: [{ videoUrl: "https://example.com/only.mp4" }],
        cues: [],
      });

      expect(bundle.entrySegmentId).toBe("segment-1");
      expect(bundle.segments[0]?.isEntry).toBe(true);
    });

    it("throws formatted schema errors when segments are empty", () => {
      expect(() =>
        normalizeAndParseLessonBundle({
          segments: [],
          cues: [],
        })
      ).toThrow(/Invalid lesson bundle schema: segments: Too small/i);
    });
  });

  describe("buildLessonBundleJsonSchema", () => {
    it("returns a JSON schema object describing LessonBundleSchema", () => {
      const schema = buildLessonBundleJsonSchema();
      expect(typeof schema).toBe("object");
      expect(schema).not.toBeNull();
      expect(schema).toHaveProperty("properties");
    });
  });
});