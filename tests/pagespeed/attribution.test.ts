import { describe, expect, it } from "vitest";
import { PageSpeedError, parsePsiResponse } from "~/lib/pagespeed";
import { PSI_MOBILE_BEFORE_CLEANUP } from "../fixtures/psi-mobile-response";

describe("PageSpeed Insights parser & per-app script attribution", () => {
  it("extracts Core Web Vitals and attributes script weight + blocking time per app", () => {
    const result = parsePsiResponse(PSI_MOBILE_BEFORE_CLEANUP, {
      requestedUrl: "https://acme-goods.myshopify.com/",
      strategy: "mobile",
      label: "before_cleanup",
    });

    expect(result.strategy).toBe("mobile");
    expect(result.label).toBe("before_cleanup");
    expect(result.metrics.performanceScore).toBe(54);
    expect(result.metrics.lcpMs).toBe(3820);
    expect(result.metrics.tbtMs).toBe(640);
    expect(result.metrics.clsScore).toBe(0.084);
    expect(result.metrics.fcpMs).toBe(1940);

    // Total script bytes excludes hero.webp image (210_000)
    // 18400 + 42000 + 96500 + 64200 + 148000 + 55000 = 424_100
    expect(result.metrics.totalScriptBytes).toBe(424_100);
    // Third-party script bytes excludes first-party (18400 + 42000 = 60400)
    expect(result.metrics.thirdPartyScriptBytes).toBe(363_700);
    // Third-party blocking time: 290 + 140 + 95 + 65 = 590ms
    expect(result.metrics.thirdPartyBlockingMs).toBe(590);

    // Heaviest blocking app (Gorgias, 290ms) should be sorted first
    expect(result.scriptAttribution[0]?.appSlug).toBe("gorgias");
    expect(result.scriptAttribution[0]?.blockingTimeMs).toBe(290);
    expect(result.scriptAttribution[0]?.transferBytes).toBe(148_000);
    expect(result.scriptAttribution[0]?.confidence).toBe("high");
    expect(result.scriptAttribution[0]?.isFirstParty).toBe(false);

    // Known app: Klaviyo
    const klaviyo = result.scriptAttribution.find((a) => a.appSlug === "klaviyo");
    expect(klaviyo?.confidence).toBe("high");
    expect(klaviyo?.blockingTimeMs).toBe(140);
    expect(klaviyo?.mainThreadMs).toBe(260);

    // First-party Shopify + same-origin scripts grouped cleanly
    const firstParty = result.scriptAttribution.find(
      (a) => a.appSlug === "shopify-first-party",
    );
    expect(firstParty?.isFirstParty).toBe(true);
    expect(firstParty?.transferBytes).toBe(60_400);
    expect(firstParty?.scriptCount).toBe(2);

    // Unknown third-party domain must be honest with confidence = "low"
    const unknown = result.scriptAttribution.find(
      (a) => a.appSlug === "unknown:cdn.unknown-upsell-app.example",
    );
    expect(unknown).toBeDefined();
    expect(unknown?.confidence).toBe("low");
    expect(unknown?.isFirstParty).toBe(false);
    expect(unknown?.transferBytes).toBe(55_000);
    expect(unknown?.blockingTimeMs).toBe(65);
  });

  it("throws INVALID_RESPONSE when lighthouseResult.audits is missing", () => {
    expect(() =>
      parsePsiResponse({}, { requestedUrl: "https://acme-goods.myshopify.com/" }),
    ).toThrow(PageSpeedError);
  });
});
