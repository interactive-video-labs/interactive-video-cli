import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  runSyncCheck,
  runSyncReplay,
  runSyncSession,
  runSyncValidateTransition,
  SyncApiError,
  toSyncApiError,
  type BackendSyncProfile,
  type DecisionLedgerEntry,
} from "../../src/commands/sync/index.js";

// Mock the adapter layer used by the sync barrel exports
const mocks = vi.hoisted(() => ({
  checkHealth: vi.fn(),
  validateTransition: vi.fn(),
  getSessionState: vi.fn(),
  recordDecision: vi.fn(),
  getRouteTemplates: vi.fn(),
}));

vi.mock("../../src/adapters/backendHttp/index.js", () => {
  class MockBackendHttpError extends Error {
    readonly status: number;
    readonly url: string;
    readonly adapter: string;
    readonly details?: unknown;

    constructor(
      message: string,
      status: number,
      url: string,
      adapter = "fastapi",
      details?: unknown
    ) {
      super(message);
      this.name = "BackendHttpError";
      this.status = status;
      this.url = url;
      this.adapter = adapter;
      this.details = details;
    }
  }

  class MockBackendHttpClient {
    checkHealth = mocks.checkHealth;
    validateTransition = mocks.validateTransition;
    getSessionState = mocks.getSessionState;
    recordDecision = mocks.recordDecision;
    getRouteTemplates = mocks.getRouteTemplates;
  }

  return {
    BackendHttpError: MockBackendHttpError,
    DEFAULT_BACKEND_ROUTES: {
      health: "/health",
      validateTransition: "/api/v1/transitions/validate",
      recordDecision: "/api/v1/decisions",
      sessionState: "/api/v1/sessions/{sessionId}",
      projectBundle: "/api/v1/projects/{projectId}",
    },
    BackendHttpClient: vi.fn(function () {
      return new MockBackendHttpClient();
    }),
    createBackendHttpClient: vi.fn(function () {
      return new MockBackendHttpClient();
    }),
  };
});

const baseProfile: BackendSyncProfile = {
  name: "local-dev",
  baseUrl: "http://127.0.0.1:8000",
  adapter: "fastapi",
  authToken: "tok_test",
  timeoutMs: 5000,
};

const tempDirs: string[] = [];

async function makeTempLedger(content: unknown): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "ivlabs-sync-"));
  tempDirs.push(dir);
  const filePath = path.join(dir, "ledger.json");
  await writeFile(filePath, JSON.stringify(content), "utf8");
  return filePath;
}

beforeEach(() => {
  mocks.getRouteTemplates.mockReturnValue({
    health: "/health",
    validateTransition: "/api/v1/transitions/validate",
    recordDecision: "/api/v1/decisions",
    sessionState: "/api/v1/sessions/{sessionId}",
  });
  process.exitCode = undefined;
});

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true }))
  );
  process.exitCode = undefined;
});

describe("SyncApiError & toSyncApiError", () => {
  it("preserves existing SyncApiError instances", () => {
    const original = new SyncApiError("boom", 502, "http://localhost:8000/health", {
      code: "UPSTREAM",
    });
    expect(toSyncApiError(original)).toBe(original);
  });

  it("returns null for non-HTTP / unknown errors", () => {
    expect(toSyncApiError(new Error("network down"))).toBeNull();
    expect(toSyncApiError("string-error")).toBeNull();
  });
});

describe("runSyncCheck", () => {
  it("reports reachable=true and writes JSON when opts.json is set", async () => {
    mocks.checkHealth.mockResolvedValue({ status: 200 });
    const stdoutSpy = vi.spyOn(process.stdout, "write").mockReturnValue(true);

    const report = await runSyncCheck(baseProfile, { json: true });

    expect(report).toMatchObject({
      profile: "local-dev",
      adapter: "fastapi",
      baseUrl: "http://127.0.0.1:8000",
      reachable: true,
      status: 200,
      checkedEndpoints: {
        health: "/health",
        validateTransition: "/api/v1/transitions/validate",
        recordDecision: "/api/v1/decisions",
        sessionState: "/api/v1/sessions/{sessionId}",
      },
    });
    expect(typeof report.latencyMs).toBe("number");
    expect(stdoutSpy).toHaveBeenCalledTimes(1);
    expect(process.exitCode).toBeUndefined();
  });

  it("captures error and sets exitCode=1 on failed health check", async () => {
    mocks.checkHealth.mockRejectedValue(new Error("ECONNREFUSED"));
    const stderrSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const report = await runSyncCheck({ ...baseProfile, name: undefined }, { json: false });

    expect(report.profile).toBe("default");
    expect(report.reachable).toBe(false);
    expect(report.status).toBeNull();
    expect(report.error).toBe("ECONNREFUSED");
    expect(stderrSpy).toHaveBeenCalled();
    expect(process.exitCode).toBe(1);
  });
});

describe("runSyncValidateTransition", () => {
  it("defaults allowedChoices to [choiceId] and returns valid result", async () => {
    mocks.validateTransition.mockResolvedValue({
      data: { valid: true, normalizedTargetSegmentId: "seg-2" },
    });

    const res = await runSyncValidateTransition(baseProfile, {
      currentNode: "seg-1",
      choiceId: "choice-a",
      sessionId: "sess-1",
      projectId: "proj-1",
    });

    expect(mocks.validateTransition).toHaveBeenCalledWith({
      currentNode: "seg-1",
      choiceId: "choice-a",
      allowedChoices: ["choice-a"],
      sessionId: "sess-1",
      projectId: "proj-1",
    });
    expect(res.valid).toBe(true);
    expect(process.exitCode).toBeUndefined();
  });

  it("sets exitCode=1 when transition is invalid", async () => {
    mocks.validateTransition.mockResolvedValue({
      data: { valid: false, reason: "Disallowed branch" },
    });
    vi.spyOn(console, "log").mockImplementation(() => {});

    const res = await runSyncValidateTransition(baseProfile, {
      currentNode: "seg-1",
      choiceId: "choice-bad",
    });

    expect(res.valid).toBe(false);
    expect(process.exitCode).toBe(1);
  });
});

describe("runSyncSession", () => {
  it("fetches and returns session state, emitting JSON when requested", async () => {
    const state = { currentSegmentId: "seg-3", score: 10 };
    mocks.getSessionState.mockResolvedValue({ data: state });
    const stdoutSpy = vi.spyOn(process.stdout, "write").mockReturnValue(true);

    const result = await runSyncSession(baseProfile, "sess-42", { json: true });

    expect(mocks.getSessionState).toHaveBeenCalledWith("sess-42");
    expect(result).toEqual(state);
    expect(stdoutSpy).toHaveBeenCalledWith(
      `${JSON.stringify({ sessionId: "sess-42", state }, null, 2)}\n`
    );
  });
});

describe("runSyncReplay", () => {
  it("supports { decisions: [...] } ledgers in dryRun mode without posting", async () => {
    const entries: DecisionLedgerEntry[] = [
      {
        sessionId: "s-1",
        segmentId: "seg-1",
        cueId: "cue-1",
        interactionType: "choice",
        response: "opt-a",
      },
      {
        sessionId: "s-1",
        segmentId: "seg-2",
        cueId: "cue-2",
        interactionType: "choice",
        response: "opt-b",
      },
    ];
    const ledgerPath = await makeTempLedger({ decisions: entries });

    const report = await runSyncReplay(baseProfile, ledgerPath, { dryRun: true, json: true });

    expect(report).toMatchObject({
      totalEntries: 2,
      replayed: 2,
      skipped: 0,
      failed: 0,
      dryRun: true,
      errors: [],
    });
    expect(mocks.recordDecision).not.toHaveBeenCalled();
  });

  it("skips incomplete entries, records failures, and sets exitCode=1", async () => {
    const ledgerPath = await makeTempLedger([
      { sessionId: "", cueId: "cue-missing-session", segmentId: "seg-1", interactionType: "choice", response: "x" },
      { sessionId: "s-1", cueId: "cue-ok", segmentId: "seg-1", interactionType: "choice", response: "x" },
      { sessionId: "s-1", cueId: "cue-fail", segmentId: "seg-2", interactionType: "choice", response: "y" },
    ]);
    mocks.recordDecision
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("500 Internal Server Error"));
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});

    const report = await runSyncReplay(baseProfile, ledgerPath);

    expect(report.totalEntries).toBe(3);
    expect(report.replayed).toBe(1);
    expect(report.skipped).toBe(1);
    expect(report.failed).toBe(1);
    expect(report.errors).toEqual([
      { index: 0, cueId: "cue-missing-session", message: "Skipped entry missing sessionId or cueId." },
      { index: 2, cueId: "cue-fail", message: "500 Internal Server Error" },
    ]);
    expect(process.exitCode).toBe(1);
  });

  it("throws when ledger contains no entries", async () => {
    const ledgerPath = await makeTempLedger({ decisions: [] });
    await expect(runSyncReplay(baseProfile, ledgerPath)).rejects.toThrow(/No decision entries found/);
  });
});