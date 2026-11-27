import { describe, expect, it } from "vitest";
import { buildAppLedgerReport, parseAppCostsCsv } from "~/lib/ledger";
import { parsePsiResponse } from "~/lib/pagespeed";
import { scanThemeFiles } from "~/lib/scanner";
import { DIRTY_STORE_FIXTURE } from "../fixtures/dirty-store";
import { PSI_MOBILE_BEFORE_CLEANUP } from "../fixtures/psi-mobile-response";

describe("App Cost Ledger & ROI calculator", () => {
  it("joins residue findings, PageSpeed script costs, and monthly app fees into canonical report data", () => {
    const scanResult = scanThemeFiles(DIRTY_STORE_FIXTURE, {
      themeId: "gid://shopify/OnlineStoreTheme/1001",
      themeName: "Dawn (Live)",
      themeRole: "main",
      installedAppSlugs: ["klaviyo"],
    });

    const pageSpeedRun = parsePsiResponse(PSI_MOBILE_BEFORE_CLEANUP, {
      requestedUrl: "https://acme-goods.myshopify.com/",
      strategy: "mobile",
    });

    const report = buildAppLedgerReport({
      shopDomain: "acme-goods.myshopify.com",
      generatedAt: "2026-11-28T00:30:00.000Z",
      scanResult,
      pageSpeedRun,
      costEntries: [
        {
          appSlug: "klaviyo",
          appName: "Klaviyo",
          monthlyCostCents: 15000, // $150/mo
          attributedRevCents: 185000, // $1,850/mo
          attributionConfidence: "high",
          isActive: true,
        },
        {
          appSlug: "privy",
          appName: "Privy Popups",
          monthlyCostCents: 7000, // $70/mo
          attributedRevCents: 4000, // $40/mo -> < 1x ROI
          attributionConfidence: "medium",
          isActive: true,
        },
      ],
    });

    expect(report.mobilePerformanceScore).toBe(54);
    expect(report.totals.totalMonthlyCostCents).toBe(22000);
    expect(report.totals.totalAttributedRevCents).toBe(189000);

    const klaviyo = report.rows.find((r) => r.appSlug === "klaviyo");
    expect(klaviyo?.roiMultiple).toBe(12.33);
    expect(klaviyo?.netValueCents).toBe(170000);
    expect(klaviyo?.blockingTimeMs).toBe(140);
    expect(klaviyo?.verdict).toBe("healthy");

    const privy = report.rows.find((r) => r.appSlug === "privy");
    expect(privy?.verdict).toBe("review_roi");

    // Gorgias is uninstalled residue still adding 290ms blocking time!
    const gorgias = report.rows.find((r) => r.appSlug === "gorgias");
    expect(gorgias?.isResidueOnly).toBe(true);
    expect(gorgias?.blockingTimeMs).toBe(290);
    expect(gorgias?.verdict).toBe("remove_residue");
  });

  it("parses merchant CSV app cost imports cleanly", () => {
    const csv = [
      "app_name,app_slug,monthly_cost_usd,attributed_revenue_usd,attribution_confidence,is_active",
      "Klaviyo,klaviyo,150.00,2400.00,high,true",
      "Judge.me,judgeme,15.00,,low,false",
    ].join("\n");

    const parsed = parseAppCostsCsv(csv);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toEqual({
      appName: "Klaviyo",
      appSlug: "klaviyo",
      monthlyCostCents: 15000,
      attributedRevCents: 240000,
      attributionConfidence: "high",
      isActive: true,
    });
    expect(parsed[1]?.attributedRevCents).toBeNull();
    expect(parsed[1]?.isActive).toBe(false);
  });
});
