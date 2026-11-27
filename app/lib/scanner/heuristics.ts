import {
  extractHostname,
  isFirstPartyDomain,
  isFirstPartyFile,
  isFirstPartyLine,
} from "./first-party";
import { findSignatureByDomain } from "./signatures";
import type { ScanFinding, ThemeFile } from "./types";

const EXTERNAL_SCRIPT_REGEX = /<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/i;

/**
 * Detects explicit third-party app/widget injection marker comments such as:
 *   <!-- Start of FooBar App -->
 *   <!-- Added by XYZ Widget -->
 *   <!-- Injected by SomePlugin -->
 * Intentionally strict to avoid flagging normal theme layout comments.
 */
const APP_MARKER_COMMENT_REGEX =
  /<!--\s*(?:(?:start|begin)\s+of\s+[^-]{2,60}?\b(?:app|widget|plugin)\b|(?:added|injected|installed)\s+by\s+[^-]{2,60}?)\s*-->/i;

const LIQUID_SNIPPET_REF_REGEX =
  /\{%-?\s*(?:render|include)\s+['"]([^'"]+)['"]/g;

function collectReferencedSnippets(files: ThemeFile[]): Set<string> {
  const refs = new Set<string>();
  for (const file of files) {
    for (const match of file.content.matchAll(LIQUID_SNIPPET_REF_REGEX)) {
      const name = match[1]?.trim().toLowerCase();
      if (name) {
        refs.add(name);
      }
    }
  }
  return refs;
}

export interface HeuristicContext {
  files: ThemeFile[];
  /** Set of `${normalizedPath}:${lineNumber}` already matched by known signatures */
  matchedLineKeys: Set<string>;
  /** Set of normalized file paths already matched as known app files */
  matchedFilePaths: Set<string>;
}

/**
 * Heuristic residue detector for unknown third-party scripts, app marker comments,
 * and unreferenced non-first-party snippet files.
 *
 * Heuristics NEVER emit `safeToAutoRemove: true` and NEVER flag first-party code.
 */
export function runHeuristicDetectors(ctx: HeuristicContext): ScanFinding[] {
  const findings: ScanFinding[] = [];
  const referencedSnippets = collectReferencedSnippets(ctx.files);

  for (const file of ctx.files) {
    const normalizedPath = file.path.replace(/\\/g, "/").replace(/^\/+/, "");
    const lines = file.content.split(/\r?\n/);

    // 1. Line-level heuristics (unknown third-party scripts & app injection markers)
    for (let i = 0; i < lines.length; i++) {
      const lineNumber = i + 1;
      const line = lines[i] ?? "";
      const trimmed = line.trim();
      if (!trimmed) continue;

      const lineKey = `${normalizedPath}:${lineNumber}`;
      if (ctx.matchedLineKeys.has(lineKey)) continue;
      if (isFirstPartyLine(line)) continue;

      // 1a. External <script src="..."> not owned by Shopify or a known signature
      const scriptMatch = EXTERNAL_SCRIPT_REGEX.exec(line);
      if (scriptMatch?.[1]) {
        const rawSrc = scriptMatch[1];
        const host = extractHostname(rawSrc);
        if (host && !isFirstPartyDomain(host) && !findSignatureByDomain(host)) {
          findings.push({
            id: `heuristic-external-script:${normalizedPath}:${lineNumber}`,
            signatureId: "heuristic-external-script",
            appSlug: `unknown:${host}`,
            appName: `Unknown third-party script (${host})`,
            category: "other",
            confidence: "low",
            matchType: "heuristic_script",
            evidence: {
              file: normalizedPath,
              line: lineNumber,
              endLine: lineNumber,
              matchedSignature: host,
              codeSnippet: trimmed.slice(0, 220),
            },
            reason: `Loads external JavaScript from unrecognized third-party domain "${host}". Verify whether this app is still installed and needed.`,
            isOrphanedFile: false,
            appCurrentlyInstalled: false,
            safeToAutoRemove: false,
          });
          continue;
        }
      }

      // 1b. Explicit third-party app marker comment
      const commentMatch = APP_MARKER_COMMENT_REGEX.exec(line);
      if (commentMatch?.[0]) {
        findings.push({
          id: `heuristic-app-comment:${normalizedPath}:${lineNumber}`,
          signatureId: "heuristic-app-comment",
          appSlug: "unknown-app-comment",
          appName: "Unidentified App Marker Comment",
          category: "other",
          confidence: "medium",
          matchType: "heuristic_comment",
          evidence: {
            file: normalizedPath,
            line: lineNumber,
            endLine: lineNumber,
            matchedSignature: commentMatch[0],
            codeSnippet: trimmed.slice(0, 220),
          },
          reason: `Found an explicit app/widget marker comment ("${commentMatch[0]}") not tied to a known signature. Review surrounding block for leftover code.`,
          isOrphanedFile: false,
          appCurrentlyInstalled: false,
          safeToAutoRemove: false,
        });
      }
    }

    // 2. Orphaned non-first-party snippet files (never referenced via render/include)
    if (
      normalizedPath.startsWith("snippets/") &&
      normalizedPath.endsWith(".liquid") &&
      !ctx.matchedFilePaths.has(normalizedPath) &&
      !isFirstPartyFile(normalizedPath)
    ) {
      const snippetName = normalizedPath
        .slice("snippets/".length, -".liquid".length)
        .toLowerCase();

      if (!referencedSnippets.has(snippetName)) {
        const preview = lines
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, 2)
          .join(" ")
          .slice(0, 220);

        findings.push({
          id: `heuristic-orphaned-snippet:${normalizedPath}:1`,
          signatureId: "heuristic-orphaned-snippet",
          appSlug: `orphan-snippet:${snippetName}`,
          appName: `Unreferenced snippet (${snippetName}.liquid)`,
          category: "other",
          confidence: "low",
          matchType: "orphaned_file",
          evidence: {
            file: normalizedPath,
            line: 1,
            endLine: Math.max(1, lines.length),
            matchedSignature: normalizedPath,
            codeSnippet: preview || "(empty snippet file)",
          },
          reason: `Snippet "${normalizedPath}" is not a standard first-party theme file and is not referenced by any {% render %} or {% include %} tag in the theme.`,
          isOrphanedFile: true,
          appCurrentlyInstalled: false,
          safeToAutoRemove: false,
        });
      }
    }
  }

  return findings;
}
