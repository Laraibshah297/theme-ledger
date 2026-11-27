import {
  comparePageSpeedRuns,
  type StoredPageSpeedRun,
} from "~/lib/pagespeed";

export interface RegressionThresholds {
  /** Trigger when mobile performance score drops by >= N points (default: 8) */
  minScoreDrop?: number;
  /** Trigger when Total Blocking Time increases by >= N ms (default: 150) */
  minTbtIncreaseMs?: number;
  /** Trigger when LCP increases by >= N ms (default: 500) */
  minLcpIncreaseMs?: number;
}

export interface SuspectedAppChange {
  appSlug: string;
  appName: string;
  reason: "newly_added" | "blocking_increased";
  blockingDeltaMs: number;
  bytesDelta: number;
}

export interface RegressionEvaluation {
  triggered: boolean;
  severity: "none" | "warning" | "critical";
  shopId: string;
  previousRunId: string;
  currentRunId: string;
  previousScore: number;
  currentScore: number;
  dropPoints: number;
  lcpDeltaMs: number;
  tbtDeltaMs: number;
  suspectedApps: SuspectedAppChange[];
  summaryMessage: string;
}

/**
 * Evaluates whether a new mobile PageSpeed run represents a performance regression
 * compared to the previous baseline, and attributes suspected newly installed or heavier apps.
 */
export function evaluatePerformanceRegression(
  previousRun: StoredPageSpeedRun,
  currentRun: StoredPageSpeedRun,
  thresholds: RegressionThresholds = {},
): RegressionEvaluation {
  const minScoreDrop = thresholds.minScoreDrop ?? 8;
  const minTbtIncreaseMs = thresholds.minTbtIncreaseMs ?? 150;
  const minLcpIncreaseMs = thresholds.minLcpIncreaseMs ?? 500;

  const diff = comparePageSpeedRuns(previousRun, currentRun);
  const dropPoints = Math.max(0, -diff.scoreDelta);

  const scoreRegressed = dropPoints >= minScoreDrop;
  const tbtRegressed = diff.tbtDeltaMs >= minTbtIncreaseMs;
  const lcpRegressed = diff.lcpDeltaMs >= minLcpIncreaseMs;
  const triggered = scoreRegressed || tbtRegressed || lcpRegressed;

  const prevBySlug = new Map(
    previousRun.scriptAttribution
      .filter((a) => !a.isFirstParty)
      .map((a) => [a.appSlug, a]),
  );

  const suspectedApps: SuspectedAppChange[] = [];

  for (const curr of currentRun.scriptAttribution) {
    if (curr.isFirstParty) continue;
    const prev = prevBySlug.get(curr.appSlug);
    if (!prev) {
      suspectedApps.push({
        appSlug: curr.appSlug,
        appName: curr.appName,
        reason: "newly_added",
        blockingDeltaMs: curr.blockingTimeMs,
        bytesDelta: curr.transferBytes,
      });
    } else {
      const blockingDeltaMs = curr.blockingTimeMs - prev.blockingTimeMs;
      const bytesDelta = curr.transferBytes - prev.transferBytes;
      if (blockingDeltaMs >= 40) {
        suspectedApps.push({
          appSlug: curr.appSlug,
          appName: curr.appName,
          reason: "blocking_increased",
          blockingDeltaMs,
          bytesDelta,
        });
      }
    }
  }

  suspectedApps.sort((a, b) => b.blockingDeltaMs - a.blockingDeltaMs);

  let severity: RegressionEvaluation["severity"] = "none";
  if (triggered) {
    severity = dropPoints >= 15 || diff.tbtDeltaMs >= 300 ? "critical" : "warning";
  }

  const suspectSummary =
    suspectedApps.length > 0
      ? ` Suspected apps: ${suspectedApps.map((s) => `${s.appName} (+${s.blockingDeltaMs}ms)`).join(", ")}.`
      : "";

  const summaryMessage = triggered
    ? `Mobile performance dropped from ${previousRun.metrics.performanceScore} to ${currentRun.metrics.performanceScore} (-${dropPoints} pts, TBT ${diff.tbtDeltaMs >= 0 ? "+" : ""}${diff.tbtDeltaMs}ms).${suspectSummary}`
    : `No regression detected (score ${previousRun.metrics.performanceScore} -> ${currentRun.metrics.performanceScore}).`;

  return {
    triggered,
    severity,
    shopId: currentRun.shopId,
    previousRunId: previousRun.id,
    currentRunId: currentRun.id,
    previousScore: previousRun.metrics.performanceScore,
    currentScore: currentRun.metrics.performanceScore,
    dropPoints,
    lcpDeltaMs: diff.lcpDeltaMs,
    tbtDeltaMs: diff.tbtDeltaMs,
    suspectedApps,
    summaryMessage,
  };
}
