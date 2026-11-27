import type { AppCategory, ConfidenceLevel } from "~/lib/scanner";

export type PageSpeedStrategy = "mobile" | "desktop";

export type PageSpeedRunLabel =
  | "baseline"
  | "before_cleanup"
  | "after_cleanup"
  | "scheduled"
  | "manual";

export type PageSpeedErrorCode =
  | "INVALID_URL"
  | "QUOTA_EXCEEDED"
  | "RATE_LIMITED"
  | "UPSTREAM_ERROR"
  | "INVALID_RESPONSE";

export class PageSpeedError extends Error {
  readonly code: PageSpeedErrorCode;
  readonly statusCode?: number;
  readonly retryAfterMs?: number;

  constructor(
    code: PageSpeedErrorCode,
    message: string,
    opts?: { statusCode?: number; retryAfterMs?: number },
  ) {
    super(message);
    this.name = "PageSpeedError";
    this.code = code;
    this.statusCode = opts?.statusCode;
    this.retryAfterMs = opts?.retryAfterMs;
  }
}

export interface ScriptAttributionItem {
  appSlug: string;
  appName: string;
  category: AppCategory | "first_party";
  isFirstParty: boolean;
  confidence: ConfidenceLevel;
  domains: string[];
  scriptCount: number;
  transferBytes: number;
  mainThreadMs: number;
  blockingTimeMs: number;
  scriptUrls: string[];
  attributionNote: string;
}

export interface PageSpeedMetrics {
  performanceScore: number; // 0-100
  lcpMs: number;
  tbtMs: number;
  clsScore: number;
  fcpMs: number;
  totalScriptBytes: number;
  thirdPartyScriptBytes: number;
  thirdPartyBlockingMs: number;
}

export interface PageSpeedRunResult {
  url: string;
  strategy: PageSpeedStrategy;
  fetchedAt: string;
  label?: PageSpeedRunLabel;
  metrics: PageSpeedMetrics;
  scriptAttribution: ScriptAttributionItem[];
}

export interface StoredPageSpeedRun extends PageSpeedRunResult {
  id: string;
  shopId: string;
}

export interface PageSpeedComparison {
  beforeRunId: string;
  afterRunId: string;
  scoreDelta: number; // positive = improved
  lcpDeltaMs: number; // negative = faster
  tbtDeltaMs: number; // negative = less blocking
  clsDelta: number;
  totalScriptBytesDelta: number; // negative = lighter
  thirdPartyScriptBytesDelta: number;
  removedApps: string[];
  addedApps: string[];
}

/** Subset of Google PageSpeed Insights v5 API JSON response used by ThemeLedger */
export interface RawPsiResponse {
  id?: string;
  analysisUTCTimestamp?: string;
  lighthouseResult?: {
    finalUrl?: string;
    requestedUrl?: string;
    categories?: {
      performance?: {
        score?: number | null;
      };
    };
    audits?: {
      "largest-contentful-paint"?: { numericValue?: number };
      "total-blocking-time"?: { numericValue?: number };
      "cumulative-layout-shift"?: { numericValue?: number };
      "first-contentful-paint"?: { numericValue?: number };
      "network-requests"?: {
        details?: {
          items?: Array<{
            url?: string;
            resourceType?: string;
            transferSize?: number;
            resourceSize?: number;
            mimeType?: string;
          }>;
        };
      };
      "bootup-time"?: {
        details?: {
          items?: Array<{
            url?: string;
            total?: number;
            scripting?: number;
            scriptParseCompile?: number;
          }>;
        };
      };
      "third-party-summary"?: {
        details?: {
          items?: Array<{
            entity?: string;
            transferSize?: number;
            blockingTime?: number;
            mainThreadTime?: number;
            subItems?: {
              items?: Array<{
                url?: string;
                transferSize?: number;
                blockingTime?: number;
                mainThreadTime?: number;
              }>;
            };
          }>;
        };
      };
    };
  };
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}
