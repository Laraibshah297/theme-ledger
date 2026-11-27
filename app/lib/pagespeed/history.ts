import type { PrismaClient } from "@prisma/client";
import type {
  PageSpeedComparison,
  PageSpeedRunResult,
  PageSpeedStrategy,
  ScriptAttributionItem,
  StoredPageSpeedRun,
} from "./types";

export interface PageSpeedHistoryStore {
  saveRun(shopId: string, run: PageSpeedRunResult): Promise<StoredPageSpeedRun>;
  listRuns(shopId: string, limit?: number): Promise<StoredPageSpeedRun[]>;
}

/**
 * In-memory history store for fast unit tests and local dry runs.
 */
export class InMemoryPageSpeedHistoryStore implements PageSpeedHistoryStore {
  private readonly runs: StoredPageSpeedRun[] = [];
  private seq = 0;

  async saveRun(shopId: string, run: PageSpeedRunResult): Promise<StoredPageSpeedRun> {
    this.seq += 1;
    const stored: StoredPageSpeedRun = {
      ...run,
      id: `psi-run-${this.seq}`,
      shopId,
    };
    this.runs.push(stored);
    return stored;
  }

  async listRuns(shopId: string, limit = 20): Promise<StoredPageSpeedRun[]> {
    return this.runs
      .filter((r) => r.shopId === shopId)
      .slice(-limit)
      .reverse();
  }
}

/**
 * PostgreSQL-backed PageSpeed history repository via Prisma.
 */
export class PrismaPageSpeedHistoryStore implements PageSpeedHistoryStore {
  constructor(private readonly db: PrismaClient) {}

  async saveRun(shopId: string, run: PageSpeedRunResult): Promise<StoredPageSpeedRun> {
    const row = await this.db.pageSpeedRun.create({
      data: {
        shopId,
        url: run.url,
        strategy: run.strategy,
        performanceScore: run.metrics.performanceScore,
        lcpMs: run.metrics.lcpMs,
        tbtMs: run.metrics.tbtMs,
        clsScore: run.metrics.clsScore,
        totalScriptBytes: run.metrics.totalScriptBytes,
        scriptAttribution: JSON.parse(JSON.stringify(run.scriptAttribution)),
        label: run.label ?? null,
      },
    });

    return {
      id: row.id,
      shopId: row.shopId,
      url: row.url,
      strategy: (row.strategy as PageSpeedStrategy) ?? "mobile",
      fetchedAt: row.createdAt.toISOString(),
      label: (row.label as PageSpeedRunResult["label"]) ?? undefined,
      metrics: {
        performanceScore: row.performanceScore,
        lcpMs: row.lcpMs,
        tbtMs: row.tbtMs,
        clsScore: row.clsScore,
        fcpMs: run.metrics.fcpMs,
        totalScriptBytes: row.totalScriptBytes,
        thirdPartyScriptBytes: run.metrics.thirdPartyScriptBytes,
        thirdPartyBlockingMs: run.metrics.thirdPartyBlockingMs,
      },
      scriptAttribution: row.scriptAttribution as unknown as ScriptAttributionItem[],
    };
  }

  async listRuns(shopId: string, limit = 20): Promise<StoredPageSpeedRun[]> {
    const rows = await this.db.pageSpeedRun.findMany({
      where: { shopId },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return rows.map((row) => {
      const attribution = (row.scriptAttribution as unknown as ScriptAttributionItem[]) ?? [];
      let thirdPartyScriptBytes = 0;
      let thirdPartyBlockingMs = 0;
      for (const item of attribution) {
        if (!item.isFirstParty) {
          thirdPartyScriptBytes += item.transferBytes;
          thirdPartyBlockingMs += item.blockingTimeMs;
        }
      }

      return {
        id: row.id,
        shopId: row.shopId,
        url: row.url,
        strategy: (row.strategy as PageSpeedStrategy) ?? "mobile",
        fetchedAt: row.createdAt.toISOString(),
        label: (row.label as PageSpeedRunResult["label"]) ?? undefined,
        metrics: {
          performanceScore: row.performanceScore,
          lcpMs: row.lcpMs,
          tbtMs: row.tbtMs,
          clsScore: row.clsScore,
          fcpMs: 0,
          totalScriptBytes: row.totalScriptBytes,
          thirdPartyScriptBytes,
          thirdPartyBlockingMs,
        },
        scriptAttribution: attribution,
      };
    });
  }
}

/**
 * Compares two PageSpeed runs (e.g. before_cleanup vs after_cleanup, or previous vs latest for regression watch).
 */
export function comparePageSpeedRuns(
  before: StoredPageSpeedRun,
  after: StoredPageSpeedRun,
): PageSpeedComparison {
  const beforeApps = new Set(
    before.scriptAttribution.filter((a) => !a.isFirstParty).map((a) => a.appSlug),
  );
  const afterApps = new Set(
    after.scriptAttribution.filter((a) => !a.isFirstParty).map((a) => a.appSlug),
  );

  const removedApps = Array.from(beforeApps)
    .filter((slug) => !afterApps.has(slug))
    .sort();
  const addedApps = Array.from(afterApps)
    .filter((slug) => !beforeApps.has(slug))
    .sort();

  return {
    beforeRunId: before.id,
    afterRunId: after.id,
    scoreDelta: after.metrics.performanceScore - before.metrics.performanceScore,
    lcpDeltaMs: after.metrics.lcpMs - before.metrics.lcpMs,
    tbtDeltaMs: after.metrics.tbtMs - before.metrics.tbtMs,
    clsDelta: Number((after.metrics.clsScore - before.metrics.clsScore).toFixed(3)),
    totalScriptBytesDelta:
      after.metrics.totalScriptBytes - before.metrics.totalScriptBytes,
    thirdPartyScriptBytesDelta:
      after.metrics.thirdPartyScriptBytes - before.metrics.thirdPartyScriptBytes,
    removedApps,
    addedApps,
  };
}
