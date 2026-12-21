import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export interface InitOptions {
  wrapper: "react" | "vue" | "angular" | "svelte";
  backend: "none" | "fastapi" | "flask";
  json?: boolean;
}

export async function runInit(targetDir = ".", opts: InitOptions) {
  const dest = path.resolve(process.cwd(), targetDir);
  await mkdir(dest, { recursive: true });

  const config = {
    $schema: "./ivlabs.schema.json",
    wrapper: opts.wrapper,
    backend: opts.backend,
    corePackage: "@interactive-video-labs/core",
  };

  await writeFile(path.join(dest, "ivlabs.config.json"), JSON.stringify(config, null, 2) + "\n");

  const result = { status: "initialized", directory: dest, ...config };
  if (opts.json) {
    process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  } else {
    console.log(`Initialized Interactive Video Labs config in ${dest} (${opts.wrapper} / ${opts.backend})`);
  }
}