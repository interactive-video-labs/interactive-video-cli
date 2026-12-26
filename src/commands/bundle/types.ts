export type {
  ChoiceOption,
  CuePoint,
  InteractionType,
  LessonBundle as IVLabsProjectBundle,
  TranslationDictionary,
  VideoSegment,
} from "../../schema/lessonBundle.js";

export interface PackOptions {
  out?: string;
  compact?: boolean;
  validate?: boolean;
  strict?: boolean;
  json?: boolean;
}

export interface DiffOptions {
  json?: boolean;
}

export interface BundlePackReport {
  input: string;
  output: string;
  version: string;
  entrySegmentId: string;
  segmentCount: number;
  cueCount: number;
  translationLocales: string[];
  strippedEditorKeys: string[];
  validationErrors: number;
  validationWarnings: number;
}

export interface BundleDiffReport {
  left: string;
  right: string;
  entrySegmentChanged: boolean;
  versionChanged: boolean;
  segments: {
    added: string[];
    removed: string[];
    changed: string[];
  };
  cues: {
    added: string[];
    removed: string[];
    changed: string[];
  };
  translationLocales: {
    added: string[];
    removed: string[];
  };
}