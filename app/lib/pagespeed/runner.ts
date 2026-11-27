import { parsePsiResponse } from "./attribution";
import { PageSpeedQuotaGuard } from "./quota";
import {
  PageSpeedError,
  type PageSpeedRunLabel,
  type PageSpeedRunResult,
  type PageSpeedStrategy,
  type RawPsiResponse,
} from "./types";

const PSI_ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";

export interface PageSpeedRunnerOptions {
  apiKey?: string;
  strategy?: PageSpeedStrategy;
  label?: PageSpeedRunLabel;
  quotaGuard?: PageSpeedQuotaGuard;
  maxRetries?: number;
  baseBackoffMs?: number;
  /** Injectable fetch for deterministic unit testing */
  fetchFn?: typeof fetch;
  /** Injectable sleep for deterministic retry testing */
  sleepFn?: (ms: number) => Promise<void>;
}

function validateStorefrontUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new PageSpeedError("INVALID_URL", `Invalid storefront URL: "${rawUrl}"`);
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new PageSpeedError(
      "INVALID_URL",
      `Unsupported URL protocol "${parsed.protocol}". Expected http: or https:.`,
    );
  }

  return parsed.toString();
}

function parseRetryAfterMs(headerValue: string | null, fallbackMs: number): number {
  if (!headerValue) return fallbackMs;
  const seconds = Number(headerValue);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.round(seconds * 1000);
  }
  const dateMs = Date.parse(headerValue);
  if (Number.isFinite(dateMs)) {
    return Math.max(0, dateMs - Date.now());
  }
  return fallbackMs;
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Runs a Google PageSpeed Insights v5 check (default: mobile) with:
 * - URL validation
 * - Local daily/per-minute quota guard
 * - Exponential backoff + Retry-After handling for 429 & transient 5xx responses
 * - Normalized Core Web Vitals + per-app script attribution
 */
export async function runPageSpeedCheck(
  rawUrl: string,
  options: PageSpeedRunnerOptions = {},
): Promise<PageSpeedRunResult> {
  const url = validateStorefrontUrl(rawUrl);
  const strategy: PageSpeedStrategy = options.strategy ?? "mobile";
  const apiKey = options.apiKey ?? process.env.PAGESPEED_API_KEY;
  const maxRetries = options.maxRetries ?? 2;
  const baseBackoffMs = options.baseBackoffMs ?? 1000;
  const fetchFn = options.fetchFn ?? fetch;
  const sleepFn = options.sleepFn ?? defaultSleep;

  if (options.quotaGuard) {
    options.quotaGuard.consumeOrThrow();
  }

  const endpoint = new URL(PSI_ENDPOINT);
  endpoint.searchParams.set("url", url);
  endpoint.searchParams.set("strategy", strategy);
  endpoint.searchParams.set("category", "performance");
  if (apiKey) {
    endpoint.searchParams.set("key", apiKey);
  }

  let attempt = 0;
  while (true) {
    const response = await fetchFn(endpoint.toString(), {
      method: "GET",
      headers: { Accept: "application/json" },
    });

    if (response.ok) {
      const payload = (await response.json()) as RawPsiResponse;
      if (payload.error) {
        throw new PageSpeedError(
          "UPSTREAM_ERROR",
          payload.error.message ?? "PageSpeed Insights returned an error payload.",
          { statusCode: payload.error.code },
        );
      }
      return parsePsiResponse(payload, {
        requestedUrl: url,
        strategy,
        label: options.label,
      });
    }

    const isRateLimited = response.status === 429;
    const isTransientServer = response.status >= 500 && response.status < 600;

    if ((isRateLimited || isTransientServer) && attempt < maxRetries) {
      const fallbackDelay = baseBackoffMs * Math.pow(2, attempt);
      const delayMs = parseRetryAfterMs(response.headers.get("Retry-After"), fallbackDelay);
      attempt += 1;
      await sleepFn(delayMs);
      continue;
    }

    const errorText = await response.text().catch(() => "");
    if (isRateLimited) {
      const retryAfterMs = parseRetryAfterMs(
        response.headers.get("Retry-After"),
        baseBackoffMs * Math.pow(2, attempt),
      );
      throw new PageSpeedError(
        "RATE_LIMITED",
        `PageSpeed Insights rate limit exceeded (HTTP 429). ${errorText}`.trim(),
        { statusCode: 429, retryAfterMs },
      );
    }

    throw new PageSpeedError(
      "UPSTREAM_ERROR",
      `PageSpeed Insights request failed with HTTP ${response.status}. ${errorText}`.trim(),
      { statusCode: response.status },
    );
  }
}
