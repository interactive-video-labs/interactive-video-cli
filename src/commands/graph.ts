import { readFile } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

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

export function validateProject(bundle: ProjectBundle): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!Array.isArray(bundle.segments) || bundle.segments.length === 0) {
    issues.push({
      severity: "error",
      code: "MISSING_ENTRY",
      message: "Project has no segments.",
    });
    return issues;
  }

  const seenSegmentIds = new Set<string>();
  for (const seg of bundle.segments) {
    if (seenSegmentIds.has(seg.id)) {
      issues.push({
        severity: "error",
        code: "DUPLICATE_SEGMENT_ID",
        segmentId: seg.id,
        message: `Duplicate segment ID "${seg.id}".`,
      });
    }
    seenSegmentIds.add(seg.id);
  }

  const segmentMap = new Map(bundle.segments.map((s) => [s.id, s]));
  const entryId = bundle.entrySegmentId ?? bundle.segments[0]?.id;

  if (!entryId || !segmentMap.has(entryId)) {
    issues.push({
      severity: "error",
      code: "MISSING_ENTRY",
      message: `Entry segment "${bundle.entrySegmentId ?? ""}" does not exist.`,
    });
    return issues;
  }

  const outgoing = new Map<string, Set<string>>();
  for (const seg of bundle.segments) {
    outgoing.set(seg.id, new Set());
    if (seg.nextSegmentId) {
      if (!segmentMap.has(seg.nextSegmentId)) {
        issues.push({
          severity: "error",
          code: "BROKEN_TARGET",
          segmentId: seg.id,
          message: `Segment "${seg.title ?? seg.id}" points to missing nextSegmentId "${seg.nextSegmentId}".`,
        });
      } else {
        outgoing.get(seg.id)!.add(seg.nextSegmentId);
      }
    }
  }

  const cuesBySegmentAndTime = new Map<string, string[]>();

  for (const cue of bundle.cues ?? []) {
    if (!cue.prompt || !cue.prompt.trim()) {
      issues.push({
        severity: "warning",
        code: "EMPTY_PROMPT",
        segmentId: cue.segmentId,
        cueId: cue.id,
        message: `Cue "${cue.id}" has an empty prompt.`,
      });
    }

    const seg = segmentMap.get(cue.segmentId);
    if (!seg) {
      issues.push({
        severity: "error",
        code: "BROKEN_TARGET",
        cueId: cue.id,
        message: `Cue "${cue.id}" references missing segment "${cue.segmentId}".`,
      });
      continue;
    }

    const bucketKey = `${cue.segmentId}:${cue.time}`;
    const bucket = cuesBySegmentAndTime.get(bucketKey) ?? [];
    bucket.push(cue.id);
    cuesBySegmentAndTime.set(bucketKey, bucket);

    if (typeof seg.duration === "number" && seg.duration > 0 && cue.time > seg.duration) {
      issues.push({
        severity: "warning",
        code: "OUT_OF_RANGE_CUE",
        segmentId: seg.id,
        cueId: cue.id,
        message: `Cue "${cue.id}" at ${cue.time}s exceeds "${seg.title ?? seg.id}" duration (${seg.duration}s).`,
      });
    }

    if (cue.interactionType === "choice-video-segment-change") {
      const options = cue.options ?? [];
      let hasAnyTarget = false;

      for (const opt of options) {
        if (opt.targetSegmentId) {
          hasAnyTarget = true;
          if (!segmentMap.has(opt.targetSegmentId)) {
            issues.push({
              severity: "error",
              code: "BROKEN_TARGET",
              segmentId: seg.id,
              cueId: cue.id,
              message: `Choice "${opt.label ?? opt.id ?? "option"}" on cue "${cue.id}" targets missing segment "${opt.targetSegmentId}".`,
            });
          } else {
            outgoing.get(seg.id)!.add(opt.targetSegmentId);
          }
        }
      }

      if (!hasAnyTarget) {
        issues.push({
          severity: "warning",
          code: "MISSING_BRANCH_TARGETS",
          segmentId: seg.id,
          cueId: cue.id,
          message: `Cue "${cue.id}" uses choice-video-segment-change but has no target segments assigned.`,
        });
      }
    }
  }

  for (const [bucketKey, cueIds] of cuesBySegmentAndTime.entries()) {
    if (cueIds.length > 1) {
      const [segmentId, timeStr] = bucketKey.split(":");
      issues.push({
        severity: "warning",
        code: "DUPLICATE_CUE_TIME",
        segmentId,
        message: `Multiple cues (${cueIds.join(", ")}) share ${timeStr}s in segment "${segmentId}".`,
      });
    }
  }

  // Cycle-safe BFS reachability from entry segment
  const visited = new Set<string>([entryId]);
  const queue: string[] = [entryId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const next of outgoing.get(current) ?? []) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }

  for (const seg of bundle.segments) {
    if (!visited.has(seg.id)) {
      issues.push({
        severity: "warning",
        code: "UNREACHABLE_SEGMENT",
        segmentId: seg.id,
        message: `Segment "${seg.title ?? seg.id}" is unreachable from "${entryId}".`,
      });
    }

    if ((outgoing.get(seg.id)?.size ?? 0) === 0 && bundle.segments.length > 1) {
      issues.push({
        severity: "warning",
        code: "DEAD_END_SEGMENT",
        segmentId: seg.id,
        message: `Segment "${seg.title ?? seg.id}" has no outgoing branch or nextSegmentId.`,
      });
    }
  }

  return issues;
}

export function hasValidationErrors(issues: ValidationIssue[]): boolean {
  return issues.some((issue) => issue.severity === "error");
}

async function loadBundle(bundlePath: string): Promise<{ resolvedPath: string; bundle: ProjectBundle }> {
  const resolvedPath = path.resolve(process.cwd(), bundlePath);
  const raw = JSON.parse(await readFile(resolvedPath, "utf8")) as Partial<ProjectBundle>;

  if (!Array.isArray(raw.segments) || !Array.isArray(raw.cues)) {
    throw new Error(`Invalid bundle at ${resolvedPath}: expected "segments" and "cues" arrays.`);
  }

  return {
    resolvedPath,
    bundle: {
      entrySegmentId: raw.entrySegmentId,
      segments: raw.segments,
      cues: raw.cues,
    },
  };
}

export async function runGraphValidate(
  bundlePath: string,
  opts: GraphValidateOptions = {}
): Promise<GraphValidateReport> {
  const { resolvedPath, bundle } = await loadBundle(bundlePath);
  const issues = validateProject(bundle);
  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;
  const valid = opts.strict ? errorCount === 0 && warningCount === 0 : errorCount === 0;

  const report: GraphValidateReport = {
    file: resolvedPath,
    segmentCount: bundle.segments.length,
    cueCount: bundle.cues.length,
    entrySegmentId: bundle.entrySegmentId ?? bundle.segments[0]?.id ?? null,
    errorCount,
    warningCount,
    valid,
    issues,
  };

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    console.log(
      `Graph check (${path.basename(resolvedPath)}): ${report.segmentCount} segments, ${report.cueCount} cues — ${errorCount} error(s), ${warningCount} warning(s)`
    );
    for (const issue of issues) {
      const prefix = issue.severity === "error" ? "ERR " : "WARN";
      console.log(`  [${prefix}] ${issue.code}: ${issue.message}`);
    }
  }

  if (!valid) {
    process.exitCode = 1;
  }

  return report;
}

export async function runGraphSimulate(bundlePath: string, opts: GraphSimulateOptions = {}) {
  const { resolvedPath, bundle } = await loadBundle(bundlePath);
  const segmentMap = new Map(bundle.segments.map((s) => [s.id, s]));
  let currentId = bundle.entrySegmentId ?? bundle.segments[0]?.id;

  if (!currentId || !segmentMap.has(currentId)) {
    throw new Error(`Cannot simulate ${resolvedPath}: no valid entry segment found.`);
  }

  const maxSteps = opts.maxSteps ?? 25;
  const scriptedChoices = [...(opts.choices ?? [])];
  const trace: Array<{
    step: number;
    segmentId: string;
    cueId?: string;
    nextSegmentId?: string;
    reason: string;
  }> = [];
  const visitedInRun = new Set<string>();

  const interactive = !opts.json && scriptedChoices.length === 0 && Boolean(input.isTTY);
  const rl = interactive ? createInterface({ input, output }) : null;

  try {
    for (let step = 1; step <= maxSteps; step++) {
      const seg = segmentMap.get(currentId);
      if (!seg) break;

      const isCycle = visitedInRun.has(seg.id);
      visitedInRun.add(seg.id);

      const segCues = bundle.cues
        .filter((c) => c.segmentId === seg.id)
        .sort((a, b) => a.time - b.time);

      const branchCue = segCues.find(
        (c) => c.interactionType === "choice-video-segment-change" && (c.options?.length ?? 0) > 0
      );

      if (!opts.json) {
        console.log(
          `\nStep ${step}: [${seg.id}] ${seg.title ?? "(untitled)"}${isCycle ? " (cycle)" : ""} — cues: ${segCues.length}`
        );
      }

      if (branchCue && branchCue.options && branchCue.options.length > 0) {
        const validOptions = branchCue.options.filter(
          (o) => o.targetSegmentId && segmentMap.has(o.targetSegmentId)
        );

        let chosenTarget: string | undefined;
        let reason = "branch";

        if (scriptedChoices.length > 0) {
          const token = scriptedChoices.shift()!;
          const idx = Number(token);
          if (Number.isInteger(idx) && idx >= 0 && idx < validOptions.length) {
            chosenTarget = validOptions[idx].targetSegmentId;
          } else {
            chosenTarget = validOptions.find((o) => o.targetSegmentId === token)?.targetSegmentId;
          }
          reason = `scripted:${token}`;
        } else if (rl && validOptions.length > 0) {
          validOptions.forEach((opt, i) => {
            console.log(`  ${i}) ${opt.label ?? opt.id ?? "choice"} -> ${opt.targetSegmentId}`);
          });
          const answer = (await rl.question("Choose branch index (or Enter for nextSegmentId): ")).trim();
          const idx = Number(answer);
          if (answer !== "" && Number.isInteger(idx) && idx >= 0 && idx < validOptions.length) {
            chosenTarget = validOptions[idx].targetSegmentId;
            reason = `interactive:${idx}`;
          }
        }

        if (chosenTarget) {
          trace.push({
            step,
            segmentId: seg.id,
            cueId: branchCue.id,
            nextSegmentId: chosenTarget,
            reason,
          });
          currentId = chosenTarget;
          continue;
        }
      }

      if (seg.nextSegmentId && segmentMap.has(seg.nextSegmentId)) {
        trace.push({
          step,
          segmentId: seg.id,
          nextSegmentId: seg.nextSegmentId,
          reason: "nextSegmentId",
        });
        currentId = seg.nextSegmentId;
      } else {
        trace.push({ step, segmentId: seg.id, reason: "terminal" });
        break;
      }
    }
  } finally {
    rl?.close();
  }

  if (opts.json) {
    process.stdout.write(`${JSON.stringify({ file: resolvedPath, trace }, null, 2)}\n`);
  } else {
    console.log(`\nSimulation complete (${trace.length} step(s)).`);
  }

  return trace;
}