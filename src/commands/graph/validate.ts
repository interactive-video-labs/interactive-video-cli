import type { ProjectBundle, ValidationIssue } from "./types.js";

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