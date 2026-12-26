export type ValidationSeverity = "error" | "warning";

export type ValidationCode =
  | "MISSING_ENTRY"
  | "DUPLICATE_SEGMENT_ID"
  | "BROKEN_TARGET"
  | "UNREACHABLE_SEGMENT"
  | "DEAD_END_SEGMENT"
  | "OUT_OF_RANGE_CUE"
  | "DUPLICATE_CUE_TIME"
  | "EMPTY_PROMPT"
  | "MISSING_BRANCH_TARGETS";

export interface ChoiceOption {
  id?: string;
  label?: string;
  targetSegmentId?: string;
}

export interface CuePoint {
  id: string;
  segmentId: string;
  time: number;
  prompt?: string;
  subtitleMatch?: string;
  interactionType?: "choice" | "text" | "choice-video-segment-change" | string;
  options?: ChoiceOption[];
}

export interface VideoSegment {
  id: string;
  title?: string;
  duration?: number;
  nextSegmentId?: string;
}

export interface ProjectBundle {
  entrySegmentId?: string;
  segments: VideoSegment[];
  cues: CuePoint[];
}

export interface ValidationIssue {
  severity: ValidationSeverity;
  code: ValidationCode;
  message: string;
  segmentId?: string;
  cueId?: string;
}

export interface GraphValidateReport {
  file: string;
  segmentCount: number;
  cueCount: number;
  entrySegmentId: string | null;
  errorCount: number;
  warningCount: number;
  valid: boolean;
  issues: ValidationIssue[];
}

export interface GraphValidateOptions {
  strict?: boolean;
  json?: boolean;
}

export interface GraphSimulateOptions {
  maxSteps?: number;
  choices?: string[];
  json?: boolean;
}

export interface SimulationStepTrace {
  step: number;
  segmentId: string;
  cueId?: string;
  nextSegmentId?: string;
  reason: string;
}