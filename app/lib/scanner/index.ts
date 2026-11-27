export { scanThemeFiles } from "./scanner";
export { APP_SIGNATURES, findSignatureByDomain } from "./signatures";
export {
  FIRST_PARTY_DOMAINS,
  extractHostname,
  isFirstPartyDomain,
  isFirstPartyFile,
  isFirstPartyLine,
  isProtectedShopifyCoreLine,
} from "./first-party";
export { runHeuristicDetectors } from "./heuristics";
export type {
  AppCategory,
  AppSignature,
  ConfidenceLevel,
  FindingEvidence,
  PatternMatchType,
  ScanFinding,
  ScanOptions,
  ScanResult,
  ScanSummary,
  SignaturePattern,
  ThemeFile,
} from "./types";
