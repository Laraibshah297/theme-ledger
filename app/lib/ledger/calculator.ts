import type { PageSpeedRunResult, ScriptAttributionItem } from "~/lib/pagespeed";
import type { ConfidenceLevel, ScanResult } from "~/lib/scanner";
import type {
  AppCostInput,
  AppLedgerRow,
  LedgerReportData,
  LedgerVerdict,
} from "./types";

export interface BuildLedgerInput {
  shopDomain: string;
  generatedAt?: string;
  scanResult: ScanResult;
  pageSpeedRun?: PageSpeedRunResult | null;
  costEntries: AppCostInput[];
}

function classifyVerdict(row: {
  isResidueOnly: boolean;
  monthlyCostCents: number;
  attributedRevCents: number | null;
  roiMultiple: number | null;
  blockingTimeMs: number;
  transferBytes: number;
}): { verdict: LedgerVerdict; reason: string } {
  if (row.isResidueOnly) {
    return {
      verdict: "remove_residue",
      reason:
        row.blockingTimeMs > 0
          ? `Uninstalled app still adds ${row.blockingTimeMs}ms blocking time (${Math.round(row.transferBytes / 1024)} KB). Remove on a duplicate theme.`
          : "Leftover theme code from an uninstalled app. Safe to review and clean on a duplicate theme.",
    };
  }

  if (row.roiMultiple !== null && row.roiMultiple < 1 && row.monthlyCostCents > 0) {
    return {
      verdict: "review_roi",
      reason: `Attributed revenue is below monthly fee (${row.roiMultiple.toFixed(1)}x ROI). Review whether this app pays for itself.`,
    };
  }

  if (row.blockingTimeMs >= 150 || row.transferBytes >= 120_000) {
    return {
      verdict: "review_speed_cost",
      reason: `High mobile speed cost (${row.blockingTimeMs}ms blocking, ${Math.round(row.transferBytes / 1024)} KB JS). Check if lighter configuration or alternative exists.`,
    };
  }

  if (row.attributedRevCents === null && row.monthlyCostCents > 0) {
    return {
      verdict: "unattributed",
      reason: "Monthly fee tracked, but revenue attribution is not yet configured.",
    };
  }

  return {
    verdict: "healthy",
    reason: "Within acceptable speed and ROI thresholds.",
  };
}

/**
 * Joins Phase 1 residue findings, Phase 2 PageSpeed script attribution, and Phase 4
 * merchant app cost/revenue entries into the canonical LedgerReportData model.
 */
export function buildAppLedgerReport(input: BuildLedgerInput): LedgerReportData {
  const costBySlug = new Map<string, AppCostInput>();
  for (const entry of input.costEntries) {
    costBySlug.set(entry.appSlug.trim().toLowerCase(), entry);
  }

  const speedBySlug = new Map<string, ScriptAttributionItem>();
  for (const item of input.pageSpeedRun?.scriptAttribution ?? []) {
    if (item.isFirstParty) continue;
    speedBySlug.set(item.appSlug.trim().toLowerCase(), item);
  }

  const residueCountBySlug = new Map<string, number>();
  const appNameBySlug = new Map<string, string>();
  const activeFromScan = new Set<string>();

  for (const finding of input.scanResult.findings) {
    const slug = finding.appSlug.trim().toLowerCase();
    appNameBySlug.set(slug, finding.appName);
    if (finding.appCurrentlyInstalled) {
      activeFromScan.add(slug);
    } else {
      residueCountBySlug.set(slug, (residueCountBySlug.get(slug) ?? 0) + 1);
    }
  }

  for (const [slug, speed] of speedBySlug.entries()) {
    if (!appNameBySlug.has(slug)) appNameBySlug.set(slug, speed.appName);
  }
  for (const [slug, cost] of costBySlug.entries()) {
    appNameBySlug.set(slug, cost.appName);
  }

  const allSlugs = new Set<string>([
    ...costBySlug.keys(),
    ...speedBySlug.keys(),
    ...residueCountBySlug.keys(),
    ...activeFromScan.keys(),
  ]);

  const rows: AppLedgerRow[] = [];

  for (const slug of allSlugs) {
    const cost = costBySlug.get(slug);
    const speed = speedBySlug.get(slug);
    const residueCount = residueCountBySlug.get(slug) ?? 0;

    const isActive =
      cost?.isActive !== undefined
        ? cost.isActive
        : activeFromScan.has(slug) || (cost !== undefined && residueCount === 0);
    const isResidueOnly = !isActive && residueCount > 0;

    const monthlyCostCents = cost?.monthlyCostCents ?? 0;
    const attributedRevCents =
      cost?.attributedRevCents !== undefined ? cost.attributedRevCents : null;
    const netValueCents =
      attributedRevCents !== null ? attributedRevCents - monthlyCostCents : null;
    const roiMultiple =
      attributedRevCents !== null && monthlyCostCents > 0
        ? Number((attributedRevCents / monthlyCostCents).toFixed(2))
        : null;

    const transferBytes = speed?.transferBytes ?? 0;
    const blockingTimeMs = speed?.blockingTimeMs ?? 0;
    const mainThreadMs = speed?.mainThreadMs ?? 0;

    const { verdict, reason } = classifyVerdict({
      isResidueOnly,
      monthlyCostCents,
      attributedRevCents,
      roiMultiple,
      blockingTimeMs,
      transferBytes,
    });

    rows.push({
      appSlug: slug,
      appName: appNameBySlug.get(slug) ?? slug,
      isActive,
      isResidueOnly,
      monthlyCostCents,
      attributedRevCents,
      netValueCents,
      roiMultiple,
      attributionConfidence: cost?.attributionConfidence ?? "low",
      transferBytes,
      blockingTimeMs,
      mainThreadMs,
      speedConfidence: speed?.confidence ?? null,
      residueFindingsCount: residueCount,
      verdict,
      verdictReason: reason,
    });
  }

  // Sort: residue first, then highest blocking time, then highest monthly cost
  rows.sort((a, b) => {
    if (a.isResidueOnly !== b.isResidueOnly) {
      return a.isResidueOnly ? -1 : 1;
    }
    if (b.blockingTimeMs !== a.blockingTimeMs) {
      return b.blockingTimeMs - a.blockingTimeMs;
    }
    if (b.monthlyCostCents !== a.monthlyCostCents) {
      return b.monthlyCostCents - a.monthlyCostCents;
    }
    return a.appName.localeCompare(b.appName);
  });

  const totals = rows.reduce(
    (acc, row) => {
      acc.totalMonthlyCostCents += row.monthlyCostCents;
      acc.totalAttributedRevCents += row.attributedRevCents ?? 0;
      acc.totalThirdPartyScriptBytes += row.transferBytes;
      acc.totalThirdPartyBlockingMs += row.blockingTimeMs;
      acc.residueFindingsCount += row.residueFindingsCount;
      if (row.verdict !== "healthy") {
        acc.appsFlaggedForReview += 1;
      }
      return acc;
    },
    {
      totalMonthlyCostCents: 0,
      totalAttributedRevCents: 0,
      totalThirdPartyScriptBytes: 0,
      totalThirdPartyBlockingMs: 0,
      residueFindingsCount: 0,
      appsFlaggedForReview: 0,
    },
  );

  return {
    shopDomain: input.shopDomain,
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    themeName: input.scanResult.themeName,
    mobilePerformanceScore: input.pageSpeedRun?.metrics.performanceScore ?? null,
    lcpMs: input.pageSpeedRun?.metrics.lcpMs ?? null,
    tbtMs: input.pageSpeedRun?.metrics.tbtMs ?? null,
    clsScore: input.pageSpeedRun?.metrics.clsScore ?? null,
    totals,
    rows,
    residueFindings: input.scanResult.findings.filter(
      (f) => !f.appCurrentlyInstalled,
    ),
    pageSpeedSummary: input.pageSpeedRun?.metrics ?? null,
  };
}

/**
 * Parses a merchant-uploaded CSV of monthly app fees and optional attributed revenue.
 * Expected header: app_name,app_slug,monthly_cost_usd,attributed_revenue_usd,attribution_confidence,is_active
 */
export function parseAppCostsCsv(csvText: string): AppCostInput[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length <= 1) return [];

  const entries: AppCostInput[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i]!.split(",").map((c) => c.trim());
    const [name, slug, costUsd, revUsd, confRaw, activeRaw] = cols;
    if (!name || !slug) continue;

    const monthlyCostCents = Math.max(0, Math.round(Number(costUsd ?? 0) * 100));
    const parsedRev =
      revUsd !== undefined && revUsd !== "" && Number.isFinite(Number(revUsd))
        ? Math.max(0, Math.round(Number(revUsd) * 100))
        : null;

    const confidence: ConfidenceLevel =
      confRaw === "high" || confRaw === "medium" || confRaw === "low"
        ? confRaw
        : "low";

    const isActive =
      activeRaw === undefined || activeRaw === ""
        ? true
        : activeRaw.toLowerCase() !== "false";

    entries.push({
      appName: name,
      appSlug: slug.toLowerCase(),
      monthlyCostCents,
      attributedRevCents: parsedRev,
      attributionConfidence: confidence,
      isActive,
    });
  }

  return entries;
}
