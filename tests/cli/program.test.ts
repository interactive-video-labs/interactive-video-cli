import { beforeEach, describe, expect, it, vi } from "vitest";
import { createProgram, getGlobals, getSyncProfile } from "../../src/cli/program.js";
import {
  loadIvLabsConfig,
  resolveBackendSyncProfile,
} from "../../src/config/ivlabsConfig.js";

vi.mock("../../src/config/ivlabsConfig.js", () => ({
  loadIvLabsConfig: vi.fn(),
  resolveBackendSyncProfile: vi.fn(),
}));

describe("cli/program", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates the ivlabs program with global options", () => {
    const program = createProgram();
    program.parse(["node", "ivlabs", "--json", "--config", "./ivlabs.config.json", "--profile", "staging"]);

    expect(program.name()).toBe("ivlabs");
    expect(getGlobals(program)).toEqual({
      json: true,
      config: "./ivlabs.config.json",
      profile: "staging",
    });
  });

  it("loads config and resolves the backend sync profile using globals", async () => {
    const loadedConfig = { exists: true, configPath: "/tmp/ivlabs.config.json" };
    const resolvedProfile = {
      name: "staging",
      adapter: "fastapi",
      baseUrl: "http://localhost:8000",
    };

    vi.mocked(loadIvLabsConfig).mockResolvedValue(loadedConfig as never);
    vi.mocked(resolveBackendSyncProfile).mockReturnValue(resolvedProfile as never);

    const program = createProgram();
    program.parse(["node", "ivlabs", "--config", "/tmp/ivlabs.config.json", "--profile", "staging"]);

    const profile = await getSyncProfile(program);

    expect(loadIvLabsConfig).toHaveBeenCalledWith({
      configPath: "/tmp/ivlabs.config.json",
      profileName: "staging",
    });
    expect(resolveBackendSyncProfile).toHaveBeenCalledWith(loadedConfig, "staging");
    expect(profile).toEqual(resolvedProfile);
  });
});