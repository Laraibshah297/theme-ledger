import { isFirstPartyFile, isProtectedShopifyCoreLine } from "./first-party";
import { runHeuristicDetectors } from "./heuristics";
import { APP_SIGNATURES } from "./signatures";
import type {
  ConfidenceLevel,
  ScanFinding,
  ScanOptions,
  ScanResult,
  ThemeFile,
} from "./types";

function normalizePath(filePath: string): string {
  return filePath.replace(/\\/g, "/").replace(/^\/+/, "");
}

function makeSnippetPreview(content: string): string {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join(" ")
    .slice(0, 220);
}

/**
 * Read-only residue scanner for Shopify theme files.
 *
 * Guarantees:
 * - Never mutates input files or edits any theme.
 * - Every finding includes a confidence level and exact evidence (file, line, matchedSignature, snippet).
 * - Never flags protected first-party Shopify directives or standard first-party theme files.
 */
export function scanThemeFiles(
  files: ThemeFile[],
  options: ScanOptions = {},
): ScanResult {
  const installedSet = new Set(
    (options.installedAppSlugs ?? []).map((s) => s.trim().toLowerCase()),
  );
  const enableHeuristics = options.enableHeuristics ?? true;

  const findings: ScanFinding[] = [];
  const matchedLineKeys = new Set<string>();
  const matchedFilePaths = new Set<string>();

  for (const file of files) {
    const normalizedPath = normalizePath(file.path);
    const lines = file.content.split(/\r?\n/);

    // Pass 1: Known app dedicated files (e.g. snippets/judgeme_core.liquid, assets/pagefly.base.css)
    if (!isFirstPartyFile(normalizedPath)) {
      for (const sig of APP_SIGNATURES) {
        const matchedFilePattern = sig.filePatterns.find((rx) =>
          rx.test(normalizedPath),
        );
        if (matchedFilePattern) {
          matchedFilePaths.add(normalizedPath);
          const isInstalled = installedSet.has(sig.appSlug);
          findings.push({
            id: `${sig.id}:file:${normalizedPath}`,
            signatureId: `${sig.id}:file`,
            appSlug: sig.appSlug,
            appName: sig.appName,
            category: sig.category,
            confidence: "high",
            matchType: "orphaned_file",
            evidence: {
              file: normalizedPath,
              line: 1,
              endLine: Math.max(1, lines.length),
              matchedSignature: normalizedPath,
              codeSnippet: makeSnippetPreview(file.content) || "(empty file)",
            },
            reason: isInstalled
              ? `Dedicated theme file belonging to installed app ${sig.appName}.`
              : `Dedicated theme file matching ${sig.appName} signature; likely leftover from an uninstalled app.`,
            isOrphanedFile: true,
            appCurrentlyInstalled: isInstalled,
            safeToAutoRemove: !isInstalled,
          });
          break; // One dedicated-file finding per file
        }
      }
    }

    // Pass 2: Line-level content pattern matching against known app signatures
    for (let i = 0; i < lines.length; i++) {
      const lineNumber = i + 1;
      const line = lines[i] ?? "";
      const trimmed = line.trim();
      if (!trimmed) continue;

      // Hard safety guardrail: never flag protected Shopify core lines
      if (isProtectedShopifyCoreLine(line)) continue;

      for (const sig of APP_SIGNATURES) {
        let matchedOnLine = false;
        for (const pattern of sig.contentPatterns) {
          const match = pattern.regex.exec(line);
          if (!match) continue;

          const isInstalled = installedSet.has(sig.appSlug);
          matchedLineKeys.add(`${normalizedPath}:${lineNumber}`);
          matchedOnLine = true;

          findings.push({
            id: `${sig.id}:${pattern.patternId}:${normalizedPath}:${lineNumber}`,
            signatureId: `${sig.id}:${pattern.patternId}`,
            appSlug: sig.appSlug,
            appName: sig.appName,
            category: sig.category,
            confidence: pattern.confidence,
            matchType: pattern.matchType,
            evidence: {
              file: normalizedPath,
              line: lineNumber,
              endLine: lineNumber,
              matchedSignature: match[0],
              codeSnippet: trimmed.slice(0, 220),
            },
            reason: isInstalled
              ? `Matched ${pattern.label} for currently installed app ${sig.appName}.`
              : `Matched ${pattern.label} for ${sig.appName}. Review or remove on a duplicate theme if ${sig.appName} is no longer installed.`,
            isOrphanedFile: false,
            appCurrentlyInstalled: isInstalled,
            safeToAutoRemove: !isInstalled && Boolean(pattern.safeToAutoRemove),
          });
          break; // Avoid duplicate findings for the same app on the same line
        }
        if (matchedOnLine) break;
      }
    }
  }

  // Pass 3: Heuristic detection (unknown third-party scripts, marker comments, orphaned snippets)
  if (enableHeuristics) {
    const heuristicFindings = runHeuristicDetectors({
      files,
      matchedLineKeys,
      matchedFilePaths,
    });
    findings.push(...heuristicFindings);
  }

  // Deterministic ordering by file -> line -> signatureId
  findings.sort((a, b) => {
    const fileCmp = a.evidence.file.localeCompare(b.evidence.file);
    if (fileCmp !== 0) return fileCmp;
    if (a.evidence.line !== b.evidence.line) {
      return a.evidence.line - b.evidence.line;
    }
    return a.signatureId.localeCompare(b.signatureId);
  });

  const byConfidence: Record<ConfidenceLevel, number> = {
    high: 0,
    medium: 0,
    low: 0,
  };
  let residueFindings = 0;
  let activeAppFindings = 0;
  const detectedAppsSet = new Set<string>();

  for (const f of findings) {
    byConfidence[f.confidence] += 1;
    if (f.appCurrentlyInstalled) {
      activeAppFindings += 1;
    } else {
      residueFindings += 1;
    }
    detectedAppsSet.add(f.appName);
  }

  return {
    themeId: options.themeId ?? "unknown-theme",
    themeName: options.themeName ?? "Untitled Theme",
    themeRole: options.themeRole ?? "main",
    scannedAt: new Date().toISOString(),
    summary: {
      filesScanned: files.length,
      totalFindings: findings.length,
      residueFindings,
      activeAppFindings,
      byConfidence,
      detectedApps: Array.from(detectedAppsSet).sort(),
    },
    findings,
  };
}
