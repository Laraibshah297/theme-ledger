import crypto from "node:crypto";
import { isFirstPartyFile } from "~/lib/scanner";
import { buildCleanupPreview } from "./preview";
import {
  CleanupError,
  type CleanupExecutionRecord,
  type CleanupPreview,
  type RollbackSnapshot,
  type ThemeMutationAdapter,
  type ThemeTarget,
} from "./types";

export { buildCleanupPreview };

function sha256(content: string): string {
  return crypto.createHash("sha256").update(content, "utf8").digest("hex");
}

function normalizePath(filePath: string): string {
  return filePath.replace(/\\/g, "/").replace(/^\/+/, "");
}

/**
 * Hard safety guardrail: ThemeLedger MUST NEVER write to or delete files in a live ("main") theme,
 * nor mutate the source theme in place.
 */
export function assertSafeDuplicateTarget(
  sourceThemeId: string,
  targetTheme: ThemeTarget,
): void {
  if (targetTheme.role === "main") {
    throw new CleanupError(
      "LIVE_THEME_FORBIDDEN",
      `Refused to modify live theme "${targetTheme.name}" (${targetTheme.id}). Cleanup is only allowed on an unpublished duplicate theme.`,
    );
  }
  if (targetTheme.id === sourceThemeId) {
    throw new CleanupError(
      "DUPLICATE_EQUALS_SOURCE",
      `Target theme ID (${targetTheme.id}) matches source theme ID. Create a duplicate theme first.`,
    );
  }
}

/**
 * Applies a cleanup preview STRICTLY to an unpublished duplicate theme,
 * recording SHA-256 verified rollback snapshots for every affected file.
 */
export async function applyCleanupToDuplicateTheme(
  adapter: ThemeMutationAdapter,
  preview: CleanupPreview,
  duplicateTheme: ThemeTarget,
): Promise<CleanupExecutionRecord> {
  assertSafeDuplicateTarget(preview.sourceThemeId, duplicateTheme);

  if (preview.plannedChanges.length === 0) {
    throw new CleanupError(
      "NO_SAFE_CHANGES",
      "No safe cleanup changes to apply.",
    );
  }

  // Capture exact pre-change snapshots from the duplicate theme before mutating
  const duplicateFiles = await adapter.readThemeFiles(duplicateTheme.id);
  const duplicateFileMap = new Map(
    duplicateFiles.map((f) => [normalizePath(f.path), f.content]),
  );

  const rollbackSnapshots: RollbackSnapshot[] = [];

  for (const change of preview.plannedChanges) {
    if (change.operation === "delete" && isFirstPartyFile(change.filePath)) {
      throw new CleanupError(
        "FIRST_PARTY_PROTECTED",
        `Refused to delete protected first-party file "${change.filePath}".`,
      );
    }

    const currentContent =
      duplicateFileMap.get(change.filePath) ?? change.originalContent;

    rollbackSnapshots.push({
      filePath: change.filePath,
      existedBefore: duplicateFileMap.has(change.filePath),
      originalContent: currentContent,
      sha256: sha256(currentContent),
    });
  }

  // Apply mutations to the duplicate theme only
  for (const change of preview.plannedChanges) {
    if (change.operation === "delete") {
      await adapter.deleteThemeFile(duplicateTheme, change.filePath);
    } else if (change.newContent !== null) {
      await adapter.upsertThemeFile(
        duplicateTheme,
        change.filePath,
        change.newContent,
      );
    }
  }

  return {
    jobId: `cleanup-${crypto.randomUUID()}`,
    sourceThemeId: preview.sourceThemeId,
    duplicateThemeId: duplicateTheme.id,
    duplicateThemeName: duplicateTheme.name,
    status: "APPLIED",
    appliedAt: new Date().toISOString(),
    changes: preview.plannedChanges,
    rollbackSnapshots,
  };
}

/**
 * Restores every modified or deleted file on the duplicate theme to its
 * exact byte-identical pre-cleanup content and verifies SHA-256 digests.
 */
export async function rollbackDuplicateTheme(
  adapter: ThemeMutationAdapter,
  execution: CleanupExecutionRecord,
  duplicateTheme: ThemeTarget,
): Promise<CleanupExecutionRecord> {
  assertSafeDuplicateTarget(execution.sourceThemeId, duplicateTheme);

  if (execution.rollbackSnapshots.length === 0) {
    throw new CleanupError(
      "SNAPSHOT_MISSING",
      "Cannot roll back cleanup job: no rollback snapshots were recorded.",
    );
  }

  for (const snap of execution.rollbackSnapshots) {
    await adapter.upsertThemeFile(
      duplicateTheme,
      snap.filePath,
      snap.originalContent,
    );
  }

  // Verify byte-identical restoration via SHA-256 comparison
  const restoredFiles = await adapter.readThemeFiles(duplicateTheme.id);
  const restoredMap = new Map(
    restoredFiles.map((f) => [normalizePath(f.path), f.content]),
  );

  for (const snap of execution.rollbackSnapshots) {
    const actual = restoredMap.get(snap.filePath);
    if (actual === undefined || sha256(actual) !== snap.sha256) {
      throw new CleanupError(
        "SNAPSHOT_MISSING",
        `Rollback verification failed for "${snap.filePath}": restored content digest mismatch.`,
      );
    }
  }

  return {
    ...execution,
    status: "ROLLED_BACK",
    rolledBackAt: new Date().toISOString(),
  };
}
