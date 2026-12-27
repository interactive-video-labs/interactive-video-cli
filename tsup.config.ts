import { defineConfig } from "tsup";
import pkg from "./package.json" with { type: "json" };

const bannerComment = [
  "/**",
  ` * ${pkg.description}`,
  ` * ${pkg.name} v${pkg.version}`,
  ` * @author ${pkg.author}`,
  ` * @license ${pkg.license}`,
  " */",
].join("\n");

export default defineConfig((options) => ({
  entry: ["src/index.ts"],
  format: ["esm"],
  outExtension() {
    return { js: ".js" };
  },
  dts: false,
  watch: options.watch,
  clean: true,
  banner: {
    js: `#!/usr/bin/env node\n${bannerComment}`,
  },
}));