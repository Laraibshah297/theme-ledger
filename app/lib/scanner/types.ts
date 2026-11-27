export type ConfidenceLevel = "high" | "medium" | "low";

export type AppCategory =
  | "reviews"
  | "email_sms"
  | "upsell"
  | "popups"
  | "support"
  | "subscriptions"
  | "loyalty"
  | "page_builder"
  | "analytics"
  | "wishlist"
  | "bundles"
  | "other";

export type PatternMatchType =
  | "script_tag"
  | "stylesheet"
  | "liquid_render"
  | "comment_marker"
  | "inline_global"
  | "dom_widget"
  | "orphaned_file"
  | "heuristic_script"
  | "heuristic_comment";

export interface ThemeFile {
  /** Shopify theme asset key, e.g. "layout/theme.liquid" or "snippets/judgeme_core.liquid" */
  path: string;
  /** Raw UTF-8 file contents */
  content: string;
}

export interface SignaturePattern {
  /** Stable identifier for this specific pattern within the signature */
  patternId: string;
  /** Human-readable description of what this pattern detects */
  label: string;
  /** Regular expression matched against individual lines (or multi-line blocks when multiline=true) */
  regex: RegExp;
  /** Base confidence when this pattern matches */
  confidence: ConfidenceLevel;
  /** Classification of the matched artifact */
  matchType: PatternMatchType;
  /** Whether a single-line or block removal is safe on a duplicate theme */
  safeToAutoRemove?: boolean;
}

export interface AppSignature {
  /** Stable unique identifier for the app signature */
  id: string;
  /** Normalized slug used across Scanner, PageSpeed attribution, and App Cost Ledger */
  appSlug: string;
  /** Display name of the Shopify app */
  appName: string;
  /** Functional category */
  category: AppCategory;
  /** Known third-party script/asset hostnames (reused in Phase 2 PageSpeed attribution) */
  domains: string[];
  /** Regex patterns matching dedicated theme files created by this app (e.g. snippets/judgeme_*.liquid) */
  filePatterns: RegExp[];
  /** Line-level content patterns inside Liquid/CSS/JS files */
  contentPatterns: SignaturePattern[];
}

export interface FindingEvidence {
  /** Shopify theme file path */
  file: string;
  /** 1-based starting line number */
  line: number;
  /** 1-based ending line number */
  endLine: number;
  /** Matched substring or filename */
  matchedSignature: string;
  /** Trimmed code snippet around the match for UI & PDF display */
  codeSnippet: string;
}

export interface ScanFinding {
  /** Deterministic ID derived from signatureId + file + line */
  id: string;
  /** ID of the signature or heuristic rule that fired */
  signatureId: string;
  /** Normalized app slug (or "unknown-third-party" for heuristics) */
  appSlug: string;
  /** Display name of the app */
  appName: string;
  /** Category of the app */
  category: AppCategory;
  /** Confidence level: high | medium | low */
  confidence: ConfidenceLevel;
  /** Type of artifact matched */
  matchType: PatternMatchType;
  /** Concrete file/line/snippet evidence */
  evidence: FindingEvidence;
  /** Plain-language explanation of why this was flagged */
  reason: string;
  /** True when the entire file appears to belong to an app */
  isOrphanedFile: boolean;
  /** True when the app is currently listed as installed (not leftover residue, but active footprint) */
  appCurrentlyInstalled: boolean;
  /** Guardrail: true only if safe to propose automated removal on a duplicate theme */
  safeToAutoRemove: boolean;
}

export interface ScanOptions {
  /** Theme metadata for reporting */
  themeId?: string;
  themeName?: string;
  themeRole?: "main" | "unpublished" | "demo";
  /**
   * Slugs of apps the merchant currently has installed (optional).
   * When provided, matches for installed apps are tagged `appCurrentlyInstalled: true`
   * and `safeToAutoRemove: false`, while matches for uninstalled apps remain residue candidates.
   */
  installedAppSlugs?: string[];
  /** Enable heuristic detection for unknown third-party scripts and markers (default: true) */
  enableHeuristics?: boolean;
}

export interface ScanSummary {
  filesScanned: number;
  totalFindings: number;
  residueFindings: number;
  activeAppFindings: number;
  byConfidence: Record<ConfidenceLevel, number>;
  detectedApps: string[];
}

export interface ScanResult {
  themeId: string;
  themeName: string;
  themeRole: "main" | "unpublished" | "demo";
  scannedAt: string;
  summary: ScanSummary;
  findings: ScanFinding[];
}
