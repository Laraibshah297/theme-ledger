import { describe, expect, it } from "vitest";
import { APP_SIGNATURES, findSignatureByDomain } from "~/lib/scanner";

describe("APP_SIGNATURES library integrity", () => {
  it("has unique signature IDs and unique app slugs", () => {
    const ids = new Set<string>();
    const slugs = new Set<string>();

    for (const sig of APP_SIGNATURES) {
      expect(ids.has(sig.id), `Duplicate signature id: ${sig.id}`).toBe(false);
      expect(slugs.has(sig.appSlug), `Duplicate appSlug: ${sig.appSlug}`).toBe(false);
      ids.add(sig.id);
      slugs.add(sig.appSlug);
    }

    expect(APP_SIGNATURES.length).toBeGreaterThanOrEqual(20);
  });

  it("ensures every signature has domains and at least one content pattern with unique patternIds", () => {
    for (const sig of APP_SIGNATURES) {
      expect(sig.appName.trim().length).toBeGreaterThan(0);
      expect(sig.domains.length).toBeGreaterThan(0);
      expect(sig.contentPatterns.length).toBeGreaterThan(0);

      const patternIds = new Set<string>();
      for (const pattern of sig.contentPatterns) {
        expect(patternIds.has(pattern.patternId)).toBe(false);
        patternIds.add(pattern.patternId);
        expect(["high", "medium", "low"]).toContain(pattern.confidence);
      }
    }
  });

  it("resolves known app domains and subdomains via findSignatureByDomain", () => {
    expect(findSignatureByDomain("static.klaviyo.com")?.appSlug).toBe("klaviyo");
    expect(findSignatureByDomain("cdn.judge.me")?.appSlug).toBe("judgeme");
    expect(findSignatureByDomain("widget.privy.com")?.appSlug).toBe("privy");
    expect(findSignatureByDomain("sub.cdn.pagefly.io")?.appSlug).toBe("pagefly");
    expect(findSignatureByDomain("cdn.shopify.com")).toBeUndefined();
    expect(findSignatureByDomain("unknown-vendor.example")).toBeUndefined();
  });
});
