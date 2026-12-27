import { execFileSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

const cliEntry = path.resolve(process.cwd(), "dist/index.js");

describe("ivlabs CLI binary", () => {
  it("prints help with all expected subcommands", () => {
    const output = execFileSync(process.execPath, [cliEntry, "--help"], {
      encoding: "utf8",
    });

    for (const cmd of ["init", "create", "migrate", "graph", "bundle", "sync", "watch", "doctor", "install"]) {
      expect(output).toContain(cmd);
    }
  });
});