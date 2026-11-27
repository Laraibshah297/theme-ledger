import { describe, expect, it, vi } from "vitest";
import {
  InMemoryPageSpeedHistoryStore,
  PageSpeedError,
  PageSpeedQuotaGuard,
  comparePageSpeedRuns,
  runPageSpeedCheck,
} from "~/lib/pagespeed";
import {
  PSI_MOBILE_AFTER_CLEANUP,
  PSI_MOBILE_BEFORE_CLEANUP,
} from "../fixtures/psi-mobile-response";

function jsonResponse(body: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("PageSpeed runner, retries, history, and before/after comparison", () => {
  it("runs a mobile PSI check, stores before/after history, and computes deltas", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(PSI_MOBILE_BEFORE_CLEANUP))
      .mockResolvedValueOnce(jsonResponse(PSI_MOBILE_AFTER_CLEANUP));

    const quotaGuard = new PageSpeedQuotaGuard({ dailyLimit: 50, perMinuteLimit: 10 });
    const history = new InMemoryPageSpeedHistoryStore();

    const beforeResult = await runPageSpeedCheck("https://acme-goods.myshopify.com/", {
      apiKey: "test-key",
      label: "before_cleanup",
      quotaGuard,
      fetchFn: fetchMock,
    });
    const beforeStored = await history.saveRun("shop-1", beforeResult);

    const afterResult = await runPageSpeedCheck(
      "https://acme-goods.myshopify.com/?preview_theme_id=9999",
      {
        apiKey: "test-key",
        label: "after_cleanup",
        quotaGuard,
        fetchFn: fetchMock,
      },
    );
    const afterStored = await history.saveRun("shop-1", afterResult);

    // Verify request URL included mobile strategy and API key
    const firstCalledUrl = String(fetchMock.mock.calls[0]?.[0]);
    expect(firstCalledUrl).toContain("strategy=mobile");
    expect(firstCalledUrl).toContain("key=test-key");

    // Verify history ordering (newest first)
    const runs = await history.listRuns("shop-1");
    expect(runs.length).toBe(2);
    expect(runs[0]?.id).toBe(afterStored.id);
    expect(runs[1]?.id).toBe(beforeStored.id);

    // Verify before vs after comparison deltas
    const diff = comparePageSpeedRuns(beforeStored, afterStored);
    expect(diff.scoreDelta).toBe(24); // 78 - 54
    expect(diff.lcpDeltaMs).toBe(-1210); // 2610 - 3820
    expect(diff.tbtDeltaMs).toBe(-410); // 230 - 640
    expect(diff.totalScriptBytesDelta).toBe(-212_200); // removed Judge.me (64200) + Gorgias (148000)
    expect(diff.removedApps).toEqual(["gorgias", "judgeme"]);
    expect(diff.addedApps).toEqual([]);
  });

  it("retries on HTTP 429 using Retry-After and succeeds when upstream recovers", async () => {
    const sleepCalls: number[] = [];
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({ error: { message: "Rate limit" } }, 429, { "Retry-After": "2" }),
      )
      .mockResolvedValueOnce(jsonResponse(PSI_MOBILE_BEFORE_CLEANUP));

    const result = await runPageSpeedCheck("https://acme-goods.myshopify.com/", {
      fetchFn: fetchMock,
      maxRetries: 2,
      sleepFn: async (ms) => {
        sleepCalls.push(ms);
      },
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sleepCalls).toEqual([2000]);
    expect(result.metrics.performanceScore).toBe(54);
  });

  it("throws RATE_LIMITED after exhausting retries on HTTP 429", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ error: { message: "Too many requests" } }, 429));

    await expect(
      runPageSpeedCheck("https://acme-goods.myshopify.com/", {
        fetchFn: fetchMock,
        maxRetries: 1,
        baseBackoffMs: 10,
        sleepFn: async () => {},
      }),
    ).rejects.toMatchObject({
      name: "PageSpeedError",
      code: "RATE_LIMITED",
      statusCode: 429,
    });
  });

  it("rejects invalid storefront URLs without consuming quota", async () => {
    const quotaGuard = new PageSpeedQuotaGuard({ dailyLimit: 5, perMinuteLimit: 5 });
    await expect(
      runPageSpeedCheck("not-a-valid-url", { quotaGuard }),
    ).rejects.toMatchObject({
      name: "PageSpeedError",
      code: "INVALID_URL",
    });

    expect(quotaGuard.getStatus().usedToday).toBe(0);
  });
});
