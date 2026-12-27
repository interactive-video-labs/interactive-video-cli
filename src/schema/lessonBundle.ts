import { z } from "zod";
import { DEFAULT_BUNDLE_VERSION } from "../config/defaults";

export const EDITOR_ONLY_BUNDLE_KEYS = [
  "nodePositions",
  "selectionState",
  "selectedSegmentId",
  "selectedCueId",
  "playheadTime",
] as const;

export const InteractionTypeSchema = z.enum([
  "choice-video-segment-change",
  "choice",
  "text",
]);

export const ChoiceOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  targetSegmentId: z.string().min(1).optional(),
  value: z.string().optional(),
});

export const CuePointSchema = z.object({
  id: z.string().min(1),
  time: z.number().finite().nonnegative(),
  subtitleMatch: z.string().min(1).optional(),
  segmentId: z.string().min(1),
  interactionType: z.union([InteractionTypeSchema, z.string().min(1)]),
  prompt: z.string(),
  options: z.array(ChoiceOptionSchema).optional(),
  placeholder: z.string().optional(),
  i18nKey: z.string().optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
});

export const VideoSegmentSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  videoUrl: z.string(),
  duration: z.number().finite().positive().optional(),
  isEntry: z.boolean().optional(),
  nextSegmentId: z.string().min(1).optional(),
});

export const TranslationDictionarySchema = z.record(
  z.string().min(1),
  z.record(z.string(), z.string())
);

export const LessonBundleSchema = z.object({
  version: z.string().min(1).default(DEFAULT_BUNDLE_VERSION),
  entrySegmentId: z.string().min(1),
  segments: z.array(VideoSegmentSchema).min(1),
  cues: z.array(CuePointSchema),
  translations: TranslationDictionarySchema.optional(),
});

export const RawEditorBundleSchema = LessonBundleSchema.extend({
  nodePositions: z.record(z.string(), z.unknown()).optional(),
  selectionState: z.unknown().optional(),
  selectedSegmentId: z.string().optional(),
  selectedCueId: z.string().optional(),
  playheadTime: z.number().finite().optional(),
});

export type InteractionType = z.infer<typeof InteractionTypeSchema>;
export type ChoiceOption = z.infer<typeof ChoiceOptionSchema>;
export type CuePoint = z.infer<typeof CuePointSchema>;
export type VideoSegment = z.infer<typeof VideoSegmentSchema>;
export type TranslationDictionary = z.infer<typeof TranslationDictionarySchema>;
export type LessonBundle = z.infer<typeof LessonBundleSchema>;
export type RawEditorBundle = z.infer<typeof RawEditorBundleSchema>;

export interface SanitizedLessonBundleResult {
  bundle: LessonBundle;
  strippedEditorKeys: string[];
}

export function normalizeAndParseLessonBundle(raw: unknown): SanitizedLessonBundleResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Lesson bundle must be a JSON object.");
  }

  const record = raw as Record<string, unknown>;
  const strippedEditorKeys = EDITOR_ONLY_BUNDLE_KEYS.filter((key) => key in record);

  const rawSegments = Array.isArray(record.segments) ? record.segments : [];
  const normalizedSegments = rawSegments.map((seg, idx) => {
    const s = seg && typeof seg === "object" && !Array.isArray(seg)
      ? (seg as Record<string, unknown>)
      : {};
    const id = typeof s.id === "string" && s.id.trim() ? s.id.trim() : `segment-${idx + 1}`;
    return {
      ...s,
      id,
      title: typeof s.title === "string" ? s.title : id,
      videoUrl: typeof s.videoUrl === "string" ? s.videoUrl : "",
    };
  });

  const entrySegmentId =
    typeof record.entrySegmentId === "string" && record.entrySegmentId.trim()
      ? record.entrySegmentId.trim()
      : normalizedSegments[0]?.id ?? "segment-1";

  const segmentsWithEntry = normalizedSegments.map((seg) => ({
    ...seg,
    isEntry: seg.id === entrySegmentId || Boolean((seg as Record<string, unknown>).isEntry),
  }));

  const rawCues = Array.isArray(record.cues) ? record.cues : [];
  const normalizedCues = rawCues.map((cue, idx) => {
    const c = cue && typeof cue === "object" && !Array.isArray(cue)
      ? (cue as Record<string, unknown>)
      : {};
    return {
      ...c,
      id: typeof c.id === "string" && c.id.trim() ? c.id.trim() : `cue-${idx + 1}`,
      time: typeof c.time === "number" && Number.isFinite(c.time) ? c.time : 0,
      segmentId:
        typeof c.segmentId === "string" && c.segmentId.trim()
          ? c.segmentId.trim()
          : entrySegmentId,
      interactionType:
        typeof c.interactionType === "string" && c.interactionType.trim()
          ? c.interactionType
          : "choice",
      prompt: typeof c.prompt === "string" ? c.prompt : "",
    };
  });

  const candidate: Record<string, unknown> = {
    version:
      typeof record.version === "string" && record.version.trim()
        ? record.version.trim()
        : DEFAULT_BUNDLE_VERSION,
    entrySegmentId,
    segments: segmentsWithEntry,
    cues: normalizedCues,
    ...(record.translations !== undefined ? { translations: record.translations } : {}),
  };

  const parsed = LessonBundleSchema.safeParse(candidate);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid lesson bundle schema: ${details}`);
  }

  return {
    bundle: parsed.data,
    strippedEditorKeys,
  };
}

export function buildLessonBundleJsonSchema(): Record<string, unknown> {
  return z.toJSONSchema(LessonBundleSchema) as Record<string, unknown>;
}