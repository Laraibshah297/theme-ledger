import type { ScanFinding, ThemeFile } from "~/lib/scanner";

export type CleanupErrorCode =
  | "LIVE_THEME_FORBIDDEN"
  | "DUPLICATE_EQUALS_SOURCE"
  | "FIRST_PARTY_PROTECTED"
  | "NO_SAFE_CHANGES"
  | "SNAPSHOT_MISSING";

export class CleanupError extends Error {
  readonly code: CleanupErrorCode;

  constructor(code: CleanupErrorCode, message: string) {
    super(message);
    this.name = "CleanupError";
    this.code = code;
  }
}

export interface ThemeTarget {
  id: string;
  name: string;
  role: "main" | "unpublished" | "demo";
}

export type FileOperationKind = "modify" | "delete";

export interface PlannedFileChange {
  filePath: string;
  operation: FileOperationKind;
  removedLines: number[];
  originalContent: string;
  newContent: string | null; // null when operation === "delete"
  unifiedDiff: string;
  findingIds: string[];
}

export interface CleanupPreview {
  sourceThemeId: string;
  plannedChanges: PlannedFileChange[];
  skippedFindings: Array<{ findingId: string; reason: string }>;
  totalFilesModified: number;
  totalFilesDeleted: number;
  totalLinesRemoved: number;
}

/**
 * Exact byte-for-byte snapshot taken immediately before applying cleanup.
 * Used to guarantee byte-identical rollback.
 */
export interface RollbackSnapshot {
  filePath: string;
  existedBefore: boolean;
  originalContent: string;
  sha256: string;
}

export interface CleanupExecutionRecord {
  jobId: string;
  sourceThemeId: string;
  duplicateThemeId: string;
  duplicateThemeName: string;
  status: "APPLIED" | "ROLLED_BACK";
  appliedAt: string;
  rolledBackAt?: string;
  changes: PlannedFileChange[];
  rollbackSnapshots: RollbackSnapshot[];
}

export interface ThemeMutationAdapter {
  /** Creates a new unpublished duplicate theme cloned from sourceThemeId */
  duplicateTheme(sourceThemeId: string, newName: string): Promise<ThemeTarget>;
  /** Reads all text files from a theme */
  readThemeFiles(themeId: string): Promise<ThemeFile[]>;
  /** Writes (creates or updates) a text file in an UNPUBLISHED duplicate theme */
  upsertThemeFile(theme: ThemeTarget, filePath: string, content: string): Promise<void>;
  /** Deletes a file from an UNPUBLISHED duplicate theme */
  deleteThemeFile(theme: ThemeTarget, filePath: string): Promise<void>;
}
