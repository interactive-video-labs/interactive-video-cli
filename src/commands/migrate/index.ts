export {
  detectLegacyState,
  normalizeBackend,
  normalizeWrapper,
  type DetectedLegacyState,
} from "./detect.js";
export { runMigrate } from "./runner.js";
export { sanitizeProjectBundles, stripEditorMetadata } from "./sanitize.js";
export type {
  BackendType,
  MigratedIvLabsConfig,
  MigrateOptions,
  MigrationReport,
  WrapperType,
} from "./types.js";