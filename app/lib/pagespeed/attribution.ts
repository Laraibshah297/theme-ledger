import {
  extractHostname,
  findSignatureByDomain,
  isFirstPartyDomain,
} from "~/lib/scanner";
import {
  PageSpeedError,
  type PageSpeedRunLabel,
  type PageSpeedRunResult,
  type PageSpeedStrategy,
  type RawPsiResponse,
  type ScriptAttributionItem,
} from "./types";

interface MutableBucket {
  appSlug: string;
  appName: string;
  category: ScriptAttributionItem["category"];
  isFirstParty: boolean;
  confidence: ScriptAttributionItem["confidence"];
  domains: Set<string>;
  scriptUrls: Set<string>;
  transferBytes: number;
  mainThreadMs: number;
  blockingTimeMs: number;
  attributionNote: string;
}

function isScriptNetworkItem(item: {
  url?: string;
  resourceType?: string;
  mimeType?: string;
}): boolean {
  if (item.resourceType === "Script") return true;
  if (item.mimeType && /javascript|ecmascript/i.test(item.mimeType)) return true;
  if (item.url && /\.m?js(\?|$)/i.test(item.url)) return true;
  return false;
}

function resolveBucketIdentity(
  url: string,
  shopHost: string | null,
): Omit<
  MutableBucket,
  "domains" | "scriptUrls" | "transferBytes" | "mainThreadMs" | "blockingTimeMs"
> & { host: string } {
  const host = extractHostname(url) ?? "inline-or-unknown";

  // Same-origin storefront or Shopify CDN -> first-party
  if (
    (shopHost && (host === shopHost || host.endsWith(`.${shopHost}`))) ||
    isFirstPartyDomain(host)
  ) {
    return {
      host,
      appSlug: "shopify-first-party",
      appName: "Shopify & Theme (First-Party)",
      category: "first_party",
      isFirstParty: true,
      confidence: "high",
      attributionNote: "Served from storefront origin or Shopify first-party CDN.",
    };
  }

  // Known Shopify app signature match -> high confidence
  const signature = findSignatureByDomain(host);
  if (signature) {
    return {
      host,
      appSlug: signature.appSlug,
      appName: signature.appName,
      category: signature.category,
      isFirstParty: false,
      confidence: "high",
      attributionNote: `Matched known ${signature.appName} domain (${host}).`,
    };
  }

  // Unrecognized third-party domain -> honest low confidence
  return {
    host,
    appSlug: `unknown:${host}`,
    appName: `Unknown third-party (${host})`,
    category: "other",
    isFirstParty: false,
    confidence: "low",
    attributionNote: `Domain "${host}" is not in the known app signature library; attribution is estimated by hostname.`,
  };
}

function getOrCreateBucket(
  buckets: Map<string, MutableBucket>,
  url: string,
  shopHost: string | null,
): MutableBucket {
  const identity = resolveBucketIdentity(url, shopHost);
  let bucket = buckets.get(identity.appSlug);
  if (!bucket) {
    bucket = {
      appSlug: identity.appSlug,
      appName: identity.appName,
      category: identity.category,
      isFirstParty: identity.isFirstParty,
      confidence: identity.confidence,
      domains: new Set<string>(),
      scriptUrls: new Set<string>(),
      transferBytes: 0,
      mainThreadMs: 0,
      blockingTimeMs: 0,
      attributionNote: identity.attributionNote,
    };
    buckets.set(identity.appSlug, bucket);
  }
  bucket.domains.add(identity.host);
  bucket.scriptUrls.add(url);
  return bucket;
}

/**
 * Parses a raw Google PageSpeed Insights v5 response into normalized Core Web Vitals
 * and per-app script attribution (transfer weight + main-thread / blocking time).
 */
export function parsePsiResponse(
  raw: RawPsiResponse,
  options: {
    requestedUrl: string;
    strategy?: PageSpeedStrategy;
    label?: PageSpeedRunLabel;
  },
): PageSpeedRunResult {
  const lhr = raw.lighthouseResult;
  if (!lhr || !lhr.audits) {
    throw new PageSpeedError(
      "INVALID_RESPONSE",
      "PageSpeed Insights response is missing lighthouseResult.audits",
    );
  }

  const finalUrl = lhr.finalUrl ?? lhr.requestedUrl ?? options.requestedUrl;
  const shopHost = extractHostname(finalUrl);
  const audits = lhr.audits;

  const performanceScore = Math.round(
    (lhr.categories?.performance?.score ?? 0) * 100,
  );
  const lcpMs = Math.round(
    audits["largest-contentful-paint"]?.numericValue ?? 0,
  );
  const tbtMs = Math.round(audits["total-blocking-time"]?.numericValue ?? 0);
  const clsScore = Number(
    (audits["cumulative-layout-shift"]?.numericValue ?? 0).toFixed(3),
  );
  const fcpMs = Math.round(audits["first-contentful-paint"]?.numericValue ?? 0);

  const buckets = new Map<string, MutableBucket>();

  // 1. Collect script transfer sizes from network-requests
  const networkItems = audits["network-requests"]?.details?.items ?? [];
  for (const item of networkItems) {
    if (!item.url || !isScriptNetworkItem(item)) continue;
    const bucket = getOrCreateBucket(buckets, item.url, shopHost);
    const bytes = Math.max(0, Math.round(item.transferSize ?? item.resourceSize ?? 0));
    bucket.transferBytes += bytes;
  }

  // 2. Collect main-thread JS execution times from bootup-time
  const bootupItems = audits["bootup-time"]?.details?.items ?? [];
  for (const item of bootupItems) {
    if (!item.url || !item.url.startsWith("http")) continue;
    const bucket = getOrCreateBucket(buckets, item.url, shopHost);
    const totalMs = Math.max(0, Math.round(item.total ?? 0));
    bucket.mainThreadMs += totalMs;
  }

  // 3. Collect blocking time per script URL from third-party-summary subItems
  const thirdPartyItems = audits["third-party-summary"]?.details?.items ?? [];
  for (const entity of thirdPartyItems) {
    const subItems = entity.subItems?.items ?? [];
    for (const sub of subItems) {
      if (!sub.url || !sub.url.startsWith("http")) continue;
      const bucket = getOrCreateBucket(buckets, sub.url, shopHost);
      const blockingMs = Math.max(0, Math.round(sub.blockingTime ?? 0));
      bucket.blockingTimeMs += blockingMs;
      // Backfill mainThreadMs if bootup-time did not report this URL
      if (bucket.mainThreadMs === 0 && typeof sub.mainThreadTime === "number") {
        bucket.mainThreadMs += Math.max(0, Math.round(sub.mainThreadTime));
      }
      // Backfill transferBytes if network-requests did not include this URL
      if (bucket.transferBytes === 0 && typeof sub.transferSize === "number") {
        bucket.transferBytes += Math.max(0, Math.round(sub.transferSize));
      }
    }
  }

  const scriptAttribution: ScriptAttributionItem[] = Array.from(buckets.values())
    .map((b) => ({
      appSlug: b.appSlug,
      appName: b.appName,
      category: b.category,
      isFirstParty: b.isFirstParty,
      confidence: b.confidence,
      domains: Array.from(b.domains).sort(),
      scriptCount: b.scriptUrls.size,
      transferBytes: b.transferBytes,
      mainThreadMs: b.mainThreadMs,
      blockingTimeMs: b.blockingTimeMs,
      scriptUrls: Array.from(b.scriptUrls).sort(),
      attributionNote: b.attributionNote,
    }))
    .sort((a, b) => {
      // Third-party heavy blockers first, or sort by blockingTimeMs -> transferBytes -> appSlug
      if (b.blockingTimeMs !== a.blockingTimeMs) {
        return b.blockingTimeMs - a.blockingTimeMs;
      }
      if (b.transferBytes !== a.transferBytes) {
        return b.transferBytes - a.transferBytes;
      }
      return a.appSlug.localeCompare(b.appSlug);
    });

  let totalScriptBytes = 0;
  let thirdPartyScriptBytes = 0;
  let thirdPartyBlockingMs = 0;

  for (const item of scriptAttribution) {
    totalScriptBytes += item.transferBytes;
    if (!item.isFirstParty) {
      thirdPartyScriptBytes += item.transferBytes;
      thirdPartyBlockingMs += item.blockingTimeMs;
    }
  }

  return {
    url: finalUrl,
    strategy: options.strategy ?? "mobile",
    fetchedAt: raw.analysisUTCTimestamp ?? new Date().toISOString(),
    label: options.label,
    metrics: {
      performanceScore,
      lcpMs,
      tbtMs,
      clsScore,
      fcpMs,
      totalScriptBytes,
      thirdPartyScriptBytes,
      thirdPartyBlockingMs,
    },
    scriptAttribution,
  };
}
