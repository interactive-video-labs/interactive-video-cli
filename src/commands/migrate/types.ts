import type { BackendRouteTemplates } from "../../adapters/backendHttp/types";
import type { BackendKind, WrapperKind } from "../../config/types";

export type WrapperType = WrapperKind;
export type BackendType = BackendKind;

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
  routes?: Partial<BackendRouteTemplates>;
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