import { createSyncClient, toSyncApiError } from "./client.js";
import type {
  BackendSyncProfile,
  TransitionCheckOptions,
  TransitionValidationResult,
} from "./types.js";

export async function runSyncValidateTransition(
  profile: BackendSyncProfile,
  opts: TransitionCheckOptions
): Promise<TransitionValidationResult> {
  const client = createSyncClient(profile);

  let result: TransitionValidationResult;
  try {
    const res = await client.validateTransition({
      currentNode: opts.currentNode,
      choiceId: opts.choiceId,
      allowedChoices: opts.allowedChoices ?? [opts.choiceId],
      sessionId: opts.sessionId,
      projectId: opts.projectId,
    });
    result = res.data;
  } catch (err) {
    const apiErr = toSyncApiError(err);
    throw apiErr ?? err;
  }

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    console.log(
      `Transition ${opts.currentNode} --(${opts.choiceId})--> ${result.valid ? "VALID" : "INVALID"}${
        result.reason ? ` (${result.reason})` : ""
      }`
    );
  }

  if (!result.valid) {
    process.exitCode = 1;
  }

  return result;
}