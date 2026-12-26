import { stdin as input, stdout as output } from "node:process";
import { createInterface } from "node:readline/promises";
import { loadBundle } from "./loader.js";
import type { GraphSimulateOptions, SimulationStepTrace } from "./types.js";

export async function runGraphSimulate(
  bundlePath: string,
  opts: GraphSimulateOptions = {}
): Promise<SimulationStepTrace[]> {
  const { resolvedPath, bundle } = await loadBundle(bundlePath);
  const segmentMap = new Map(bundle.segments.map((s) => [s.id, s]));
  let currentId = bundle.entrySegmentId ?? bundle.segments[0]?.id;

  if (!currentId || !segmentMap.has(currentId)) {
    throw new Error(`Cannot simulate ${resolvedPath}: no valid entry segment found.`);
  }

  const maxSteps = opts.maxSteps ?? 25;
  const scriptedChoices = [...(opts.choices ?? [])];
  const trace: SimulationStepTrace[] = [];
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
        (c) =>
          c.interactionType === "choice-video-segment-change" &&
          (c.options?.length ?? 0) > 0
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
            console.log(
              `  ${i}) ${opt.label ?? opt.id ?? "choice"} -> ${opt.targetSegmentId}`
            );
          });
          const answer = (
            await rl.question("Choose branch index (or Enter for nextSegmentId): ")
          ).trim();
          const idx = Number(answer);
          if (
            answer !== "" &&
            Number.isInteger(idx) &&
            idx >= 0 &&
            idx < validOptions.length
          ) {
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