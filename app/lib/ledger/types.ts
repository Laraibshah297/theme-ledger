import type { PageSpeedRunResult } from "~/lib/pagespeed";
import type { ConfidenceLevel, ScanResult } from "~/lib/scanner";

export type LedgerVerdict =
  | "remove_residue"
  | "review_speed_cost"
  | "review_roi"
  | "healthy"
  | "unattributed";

export interface AppCostInput {
  appSlug: string;
  appName: string;
  monthlyCostCents: number;
  attributedRevCents?: number | null;
  attributionConfidence?: ConfidenceLevel;
  isActive?: boolean;
  notes?: string;
}

export interface AppLedgerRow {
  appSlug: string;
  appName: string;
  isActive: boolean;
  isResidueOnly: boolean;
  monthlyCostCents: number;
  attributedRevCents: number | null;
  netValueCents: number | null;
  roiMultiple: number | null;
  attributionConfidence: ConfidenceLevel;
  transferBytes: number;
  blockingTimeMs: number;
  mainThreadMs: number;
  speedConfidence: ConfidenceLevel | null;
  residueFindingsCount: number;
  verdict: LedgerVerdict;
  verdictReason: string;
}

export interface LedgerTotals {
  totalMonthlyCostCents: number;
  totalAttributedRevCents: number;
  totalThirdPartyScriptBytes: number;
  totalThirdPartyBlockingMs: number;
  residueFindingsCount: number;
  appsFlaggedForReview: number;
}

/**
 * Canonical data model shared by BOTH the Polaris UI and the Agency PDF report.
 * Acceptance guarantee: PDF reports and UI render from this exact structure.
 */
export interface LedgerReportData {
  shopDomain: string;
  generatedAt: string;
  themeName: string;
  mobilePerformanceScore: number | null;
  lcpMs: number | null;
  tbtMs: number | null;
  clsScore: number | null;
  totals: LedgerTotals;
  rows: AppLedgerRow[];
  residueFindings: ScanResult["findings"];
  pageSpeedSummary: PageSpeedRunResult["metrics"] | null;
}
