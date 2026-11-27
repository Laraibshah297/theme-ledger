export {
  assertSafeDuplicateTarget,
  buildCleanupPreview,
  applyCleanupToDuplicateTheme,
  rollbackDuplicateTheme,
} from "./engine";
export { createUnifiedDiff } from "./diff";
export { InMemoryThemeAdapter } from "./adapter";
export { CleanupError } from "./types";
export type {
  CleanupErrorCode,
  CleanupExecutionRecord,
  CleanupPreview,
  FileOperationKind,
  PlannedFileChange,
  RollbackSnapshot,
  ThemeMutationAdapter,
  ThemeTarget,
} from "./types";
