import { PageSpeedError } from "./types";

export interface QuotaGuardOptions {
  /** Max PSI calls per UTC day (Google default free tier is 25,000/day) */
  dailyLimit?: number;
  /** Max PSI calls per rolling 60s window (Google default is ~240/min, conservative default 60) */
  perMinuteLimit?: number;
  /** Injectable clock for deterministic unit testing */
  now?: () => number;
}

export interface QuotaStatus {
  allowed: boolean;
  usedToday: number;
  remainingDaily: number;
  usedLastMinute: number;
  remainingMinute: number;
  resetAtIso: string;
  reason?: string;
}

function utcDayKey(timestampMs: number): string {
  return new Date(timestampMs).toISOString().slice(0, 10);
}

function nextUtcMidnightIso(timestampMs: number): string {
  const d = new Date(timestampMs);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0, 0);
  return new Date(next).toISOString();
}

/**
 * Tracks daily and per-minute PageSpeed Insights API quota so ThemeLedger
 * fails gracefully before hitting Google API limits.
 */
export class PageSpeedQuotaGuard {
  private readonly dailyLimit: number;
  private readonly perMinuteLimit: number;
  private readonly now: () => number;

  private currentDay: string;
  private usedToday = 0;
  private minuteTimestamps: number[] = [];

  constructor(options: QuotaGuardOptions = {}) {
    this.dailyLimit = options.dailyLimit ?? Number(process.env.PAGESPEED_DAILY_QUOTA ?? 25000);
    this.perMinuteLimit = options.perMinuteLimit ?? 60;
    this.now = options.now ?? (() => Date.now());
    this.currentDay = utcDayKey(this.now());
  }

  private prune(nowMs: number): void {
    const today = utcDayKey(nowMs);
    if (today !== this.currentDay) {
      this.currentDay = today;
      this.usedToday = 0;
    }
    const cutoff = nowMs - 60_000;
    this.minuteTimestamps = this.minuteTimestamps.filter((ts) => ts > cutoff);
  }

  getStatus(): QuotaStatus {
    const nowMs = this.now();
    this.prune(nowMs);

    const remainingDaily = Math.max(0, this.dailyLimit - this.usedToday);
    const usedLastMinute = this.minuteTimestamps.length;
    const remainingMinute = Math.max(0, this.perMinuteLimit - usedLastMinute);

    if (remainingDaily <= 0) {
      return {
        allowed: false,
        usedToday: this.usedToday,
        remainingDaily: 0,
        usedLastMinute,
        remainingMinute,
        resetAtIso: nextUtcMidnightIso(nowMs),
        reason: `Daily PageSpeed Insights quota (${this.dailyLimit}) exhausted.`,
      };
    }

    if (remainingMinute <= 0) {
      const oldestInWindow = this.minuteTimestamps[0] ?? nowMs;
      return {
        allowed: false,
        usedToday: this.usedToday,
        remainingDaily,
        usedLastMinute,
        remainingMinute: 0,
        resetAtIso: new Date(oldestInWindow + 60_000).toISOString(),
        reason: `Per-minute PageSpeed Insights rate limit (${this.perMinuteLimit}/min) reached.`,
      };
    }

    return {
      allowed: true,
      usedToday: this.usedToday,
      remainingDaily,
      usedLastMinute,
      remainingMinute,
      resetAtIso: nextUtcMidnightIso(nowMs),
    };
  }

  /**
   * Consumes one quota unit or throws a typed PageSpeedError.
   */
  consumeOrThrow(): QuotaStatus {
    const status = this.getStatus();
    if (!status.allowed) {
      const code = status.remainingDaily <= 0 ? "QUOTA_EXCEEDED" : "RATE_LIMITED";
      const retryAfterMs = Math.max(
        1000,
        new Date(status.resetAtIso).getTime() - this.now(),
      );
      throw new PageSpeedError(code, status.reason ?? "PageSpeed quota exceeded.", {
        retryAfterMs,
      });
    }

    const nowMs = this.now();
    this.usedToday += 1;
    this.minuteTimestamps.push(nowMs);
    return this.getStatus();
  }
}
