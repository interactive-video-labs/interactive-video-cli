export {
  detectLegacyState,
  normalizeBackend,
  normalizeWrapper,
  type DetectedLegacyState,
} from "./detect";
export { runMigrate } from "./runner";
export { sanitizeProjectBundles, stripEditorMetadata } from "./sanitize";
export type {
  BackendType,
  MigratedIvLabsConfig,
  MigrateOptions,
  MigrationReport,
  WrapperType,
} from "./types";