import type { BackendKind, WrapperKind } from "../../config/ivlabsConfig";
import type { TemplateLang } from "../../templates/index";
import type { PackageManager } from "../../utils/packageManager";
import type { PythonTool } from "../../utils/pythonInstaller";

export interface InitOptions {
  wrapper?: WrapperKind;
  lang?: TemplateLang;
  backend?: BackendKind;
  profile?: string;
  backendUrl?: string;
  starterBundle?: boolean;
  writeSchema?: boolean;
  writeTemplates?: boolean;
  pythonInstall?: boolean;
  pyTool?: PythonTool;
  interactive?: boolean;
  yes?: boolean;
  json?: boolean;
  install?: boolean;
  pm?: PackageManager;
  dryRunInstall?: boolean;
}

export interface TemplateContext {
  projectName: string;
  wrapper: WrapperKind;
  lang?: TemplateLang;
  pm?: PackageManager;
  backend: BackendKind;
  corePackage: string;
  coreVersion: string;
  pythonCoreVersion: string;
  backendVersion: string;
  wrapperPackage: string;
  wrapperVersion: string;
  profileName: string;
  backendUrl: string;
}

export const WRAPPER_CHOICES = [
  { value: "react", label: "React", hint: "@interactive-video-labs/react" },
  { value: "vue", label: "Vue 3", hint: "@interactive-video-labs/vue" },
  { value: "angular", label: "Angular 15+", hint: "@interactive-video-labs/angular" },
  { value: "svelte", label: "Svelte / SvelteKit", hint: "@interactive-video-labs/svelte" },
] as const satisfies ReadonlyArray<{ value: WrapperKind; label: string; hint: string }>;

export const LANG_CHOICES = [
  { value: "ts", label: "TypeScript", hint: "Recommended — full type safety" },
  { value: "js", label: "JavaScript", hint: "Plain JS without tsconfig" },
] as const satisfies ReadonlyArray<{ value: TemplateLang; label: string; hint: string }>;

export { WRAPPER_PACKAGES } from "../../config/choices";

export const BACKEND_CHOICES = [
  { value: "none", label: "None", hint: "Frontend-only bundle" },
  { value: "fastapi", label: "FastAPI", hint: "interactive-video-labs-fastapi" },
  { value: "flask", label: "Flask", hint: "interactive-video-labs-flask" },
] as const satisfies ReadonlyArray<{ value: BackendKind; label: string; hint: string }>;

export const PACKAGE_MANAGER_CHOICES = [
  { value: "pnpm", label: "pnpm", hint: "Fast, strict lockfile (recommended)" },
  { value: "npm", label: "npm", hint: "Default Node.js package manager" },
  { value: "yarn", label: "yarn", hint: "Classic / Berry yarn workflow" },
] as const satisfies ReadonlyArray<{ value: PackageManager; label: string; hint: string }>;