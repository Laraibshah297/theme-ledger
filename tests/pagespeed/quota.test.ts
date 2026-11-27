import { describe, expect, it } from "vitest";
import { PageSpeedError, PageSpeedQuotaGuard } from "~/lib/pagespeed";

describe("PageSpeedQuotaGuard", () => {
  it("enforces per-minute rate limit and resets after 60 seconds", () => {
    let nowMs = Date.parse("2026-11-28T10:00:00.000Z");
    const guard = new PageSpeedQuotaGuard({
      dailyLimit: 100,
      perMinuteLimit: 2,
      now: () => nowMs,
    });

    guard.consumeOrThrow();
    guard.consumeOrThrow();

    expect(guard.getStatus().allowed).toBe(false);
    expect(() => guard.consumeOrThrow()).toThrowError(PageSpeedError);
    try {
      guard.consumeOrThrow();
    } catch (err) {
      expect((err as PageSpeedError).code).toBe("RATE_LIMITED");
      expect((err as PageSpeedError).retryAfterMs).toBeGreaterThan(0);
    }

    // Advance 61 seconds -> rolling minute window clears
    nowMs += 61_000;
    expect(guard.getStatus().allowed).toBe(true);
    expect(guard.getStatus().remainingMinute).toBe(2);
    expect(guard.getStatus().remainingDaily).toBe(98);
  });

  it("enforces daily quota and resets on UTC day rollover", () => {
    let nowMs = Date.parse("2026-11-28T23:59:00.000Z");
    const guard = new PageSpeedQuotaGuard({
      dailyLimit: 2,
      perMinuteLimit: 10,
      now: () => nowMs,
    });

    guard.consumeOrThrow();
    guard.consumeOrThrow();

    try {
      guard.consumeOrThrow();
      expect.unreachable("Should have thrown QUOTA_EXCEEDED");
    } catch (err) {
      expect(err).toBeInstanceOf(PageSpeedError);
      expect((err as PageSpeedError).code).toBe("QUOTA_EXCEEDED");
    }

    // Roll over to next UTC day
    nowMs = Date.parse("2026-11-29T00:00:05.000Z");
    const status = guard.getStatus();
    expect(status.allowed).toBe(true);
    expect(status.remainingDaily).toBe(2);
  });
});
