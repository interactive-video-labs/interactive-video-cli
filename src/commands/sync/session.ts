import { createSyncClient, toSyncApiError } from "./client.js";
import type { BackendSyncProfile } from "./types.js";

export async function runSyncSession(
  profile: BackendSyncProfile,
  sessionId: string,
  opts: { json?: boolean } = {}
): Promise<Record<string, unknown>> {
  const client = createSyncClient(profile);

  let data: Record<string, unknown>;
  try {
    const res = await client.getSessionState(sessionId);
    data = res.data as Record<string, unknown>;
  } catch (err) {
    const apiErr = toSyncApiError(err);
    throw apiErr ?? err;
  }

  if (opts.json) {
    process.stdout.write(`${JSON.stringify({ sessionId, state: data }, null, 2)}\n`);
  } else {
    console.log(`Session ${sessionId}:`);
    console.log(JSON.stringify(data, null, 2));
  }

  return data;
}