import {
  isFirstPartyFile,
  isProtectedShopifyCoreLine,
  type ScanFinding,
  type ThemeFile,
} from "~/lib/scanner";
import { createUnifiedDiff } from "./diff";
import type { CleanupPreview, PlannedFileChange } from "./types";

function normalizePath(filePath: string): string {
  return filePath.replace(/\\/g, "/").replace(/^\/+/, "");
}

/**
 * Browser-safe, read-only cleanup preview generator (unified diffs + first-party guardrails).
 */
export function buildCleanupPreview(
  sourceThemeId: string,
  files: ThemeFile[],
  findings: ScanFinding[],
  selectedFindingIds?: string[],
): CleanupPreview {
  const fileMap = new Map<string, ThemeFile>();
  for (const f of files) {
    fileMap.set(normalizePath(f.path), f);
  }

  const selectedSet = selectedFindingIds ? new Set(selectedFindingIds) : null;
  const skippedFindings: Array<{ findingId: string; reason: string }> = [];

  const filesToDelete = new Map<string, string[]>();
  const linesToRemoveByFile = new Map<string, Map<number, string>>();

  for (const finding of findings) {
    if (selectedSet && !selectedSet.has(finding.id)) continue;

    if (finding.appCurrentlyInstalled) {
      skippedFindings.push({
        findingId: finding.id,
        reason: `Skipped because ${finding.appName} is currently installed.`,
      });
      continue;
    }

    if (!finding.safeToAutoRemove) {
      skippedFindings.push({
        findingId: finding.id,
        reason: `Skipped because finding requires manual review (confidence: ${finding.confidence}).`,
      });
      continue;
    }

    const filePath = normalizePath(finding.evidence.file);
    const file = fileMap.get(filePath);
    if (!file) {
      skippedFindings.push({
        findingId: finding.id,
        reason: `File "${filePath}" not found in theme snapshot.`,
      });
      continue;
    }

    if (finding.isOrphanedFile) {
      if (isFirstPartyFile(filePath)) {
        skippedFindings.push({
          findingId: finding.id,
          reason: `Protected first-party file "${filePath}" cannot be deleted.`,
        });
        continue;
      }
      const existing = filesToDelete.get(filePath) ?? [];
      existing.push(finding.id);
      filesToDelete.set(filePath, existing);
      continue;
    }

    const rawLines = file.content.split(/\r?\n/);
    const lineIdx = finding.evidence.line - 1;
    const targetLine = rawLines[lineIdx];
    if (targetLine === undefined) {
      skippedFindings.push({
        findingId: finding.id,
        reason: `Line ${finding.evidence.line} out of bounds in "${filePath}".`,
      });
      continue;
    }

    if (isProtectedShopifyCoreLine(targetLine)) {
      skippedFindings.push({
        findingId: finding.id,
        reason: `Protected Shopify core directive on line ${finding.evidence.line} cannot be removed.`,
      });
      continue;
    }

    let fileLineMap = linesToRemoveByFile.get(filePath);
    if (!fileLineMap) {
      fileLineMap = new Map<number, string>();
      linesToRemoveByFile.set(filePath, fileLineMap);
    }
    fileLineMap.set(finding.evidence.line, finding.id);
  }

  const plannedChanges: PlannedFileChange[] = [];

  for (const [filePath, findingIds] of filesToDelete.entries()) {
    const file = fileMap.get(filePath)!;
    const lineCount = file.content.split(/\r?\n/).length;
    plannedChanges.push({
      filePath,
      operation: "delete",
      removedLines: Array.from({ length: lineCount }, (_, idx) => idx + 1),
      originalContent: file.content,
      newContent: null,
      unifiedDiff: createUnifiedDiff(filePath, file.content, null),
      findingIds,
    });
  }

  for (const [filePath, lineMap] of linesToRemoveByFile.entries()) {
    if (filesToDelete.has(filePath)) continue;
    const file = fileMap.get(filePath)!;
    const eol = file.content.includes("\r\n") ? "\r\n" : "\n";
    const lines = file.content.split(/\r?\n/);
    const removedLines = Array.from(lineMap.keys()).sort((a, b) => a - b);
    const removedSet = new Set(removedLines);

    const keptLines = lines.filter((_, idx) => !removedSet.has(idx + 1));
    const newContent = keptLines.join(eol);

    plannedChanges.push({
      filePath,
      operation: "modify",
      removedLines,
      originalContent: file.content,
      newContent,
      unifiedDiff: createUnifiedDiff(filePath, file.content, newContent),
      findingIds: Array.from(new Set(lineMap.values())),
    });
  }

  plannedChanges.sort((a, b) => a.filePath.localeCompare(b.filePath));

  let totalFilesModified = 0;
  let totalFilesDeleted = 0;
  let totalLinesRemoved = 0;

  for (const change of plannedChanges) {
    if (change.operation === "delete") {
      totalFilesDeleted += 1;
    } else {
      totalFilesModified += 1;
    }
    totalLinesRemoved += change.removedLines.length;
  }

  return {
    sourceThemeId,
    plannedChanges,
    skippedFindings,
    totalFilesModified,
    totalFilesDeleted,
    totalLinesRemoved,
  };
}
