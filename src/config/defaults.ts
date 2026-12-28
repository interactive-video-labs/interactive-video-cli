import { WRAPPER_PACKAGES } from "./choices";
import type { BackendKind, TemplateContext, WrapperKind } from "./types";

export const NODE_MIN_MAJOR = 22;
export const DEFAULT_BACKEND_URL = "http://localhost:8000";
export const DEFAULT_PROFILE_NAME = "local";
export const DEFAULT_CORE_PACKAGE = "@interactive-video-labs/core";
export const DEFAULT_BUNDLE_VERSION = "0.3.0";

export const DEFAULT_HTTP_TIMEOUT_MS = 10_000;
export const DEFAULT_CHECK_TIMEOUT_MS = 5_000;
export const DEFAULT_WS_MAX_RECONNECT_DELAY_MS = 15_000;

export const CONFIG_CANDIDATES = [
  "ivlabs.config.json",
  "ivlabs-create.config.json",
  ".ivlabsrc.json",
] as const;

export const PACKAGE_VERSIONS = {
  coreJs: "^0.3.11",
  wrapperJs: "^0.3.2",
  corePython: ">=0.3.2,<0.4.0",
  fastapiPython: ">=0.3.2,<0.4.0",
  flaskPython: ">=0.1.3,<0.2.0",
} as const;

export const DEMO_ASSETS = {
  mainLessonUrl: "https://interactive-video-labs.github.io/assets/main-lesson.mp4",
  secondaryInteractionUrl: "https://interactive-video-labs.github.io/assets/sample-interaction-2.mp4",
  starterIntroUrl: "https://example.com/intro.mp4",
  starterOutroUrl: "https://example.com/outro.mp4",
} as const;

export function getPythonBackendVersion(backend: BackendKind): string {
  return backend === "flask"
    ? PACKAGE_VERSIONS.flaskPython
    : PACKAGE_VERSIONS.fastapiPython;
}

export function buildDefaultTemplateContext(
  overrides: Partial<TemplateContext> & { projectName: string }
): TemplateContext {
  const wrapper: WrapperKind = overrides.wrapper ?? "react";
  const backend: BackendKind = overrides.backend ?? "none";

  return {
    projectName: overrides.projectName,
    wrapper,
    lang: overrides.lang ?? "ts",
    pm: overrides.pm,
    backend,
    corePackage: overrides.corePackage ?? DEFAULT_CORE_PACKAGE,
    coreVersion: overrides.coreVersion ?? PACKAGE_VERSIONS.coreJs,
    pythonCoreVersion: overrides.pythonCoreVersion ?? PACKAGE_VERSIONS.corePython,
    backendVersion: overrides.backendVersion ?? getPythonBackendVersion(backend),
    wrapperPackage: overrides.wrapperPackage ?? WRAPPER_PACKAGES[wrapper],
    wrapperVersion: overrides.wrapperVersion ?? PACKAGE_VERSIONS.wrapperJs,
    profileName: overrides.profileName ?? DEFAULT_PROFILE_NAME,
    backendUrl: overrides.backendUrl ?? DEFAULT_BACKEND_URL,
  };
}
