export type WrapperType = "react" | "vue" | "angular" | "svelte";
export type BackendType = "none" | "fastapi" | "flask";

export interface MigrateOptions {
  dryRun?: boolean;
  force?: boolean;
  json?: boolean;
}

export interface MigratedIvLabsConfig {
  $schema: string;
  wrapper: WrapperType;
  backend: BackendType;
  corePackage: string;
  migratedFrom: "ivlabs-create";
  routes?: {
    decisions?: string;
    sessionState?: string;
    validateTransition?: string;
  };
}

export interface MigrationReport {
  directory: string;
  dryRun: boolean;
  detectedSources: string[];
  configWritten: boolean;
  bundleSanitized: boolean;
  warnings: string[];
  config: MigratedIvLabsConfig;
}