import crypto from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { evaluatePerformanceRegression } from "~/lib/alerts";
import {
  BILLING_PLANS,
  buildOneTimeCleanupVariables,
  buildSubscriptionVariables,
  canUseFeature,
} from "~/lib/billing";
import {
  InMemoryThemeAdapter,
  applyCleanupToDuplicateTheme,
  buildCleanupPreview,
  rollbackDuplicateTheme,
} from "~/lib/cleanup";
import { buildAppLedgerReport, parseAppCostsCsv } from "~/lib/ledger";
import {
  InMemoryPageSpeedHistoryStore,
  PageSpeedQuotaGuard,
  comparePageSpeedRuns,
  runPageSpeedCheck,
} from "~/lib/pagespeed";
import { buildAgencyReportModel, generateAgencyPdfBuffer } from "~/lib/reports";
import { scanThemeFiles } from "~/lib/scanner";
import { verifyShopifyWebhookHmac } from "~/routes/webhooks.compliance";
import { DIRTY_STORE_FIXTURE } from "../fixtures/dirty-store";
import {
  PSI_MOBILE_AFTER_CLEANUP,
  PSI_MOBILE_BEFORE_CLEANUP,
} from "../fixtures/psi-mobile-response";

describe("ThemeLedger End-to-End workflow (Phases 1–6)", () => {
  it("runs scan -> PageSpeed -> duplicate cleanup + rollback -> ROI ledger -> regression watch -> PDF -> billing -> webhook HMAC", async () => {
    // 1. Seed live theme & run read-only residue scan (Phase 1)
    const adapter = new InMemoryThemeAdapter();
    const liveTheme = {
      id: "gid://shopify/OnlineStoreTheme/5001",
      name: "Dawn Live",
      role: "main" as const,
    };
    adapter.seedTheme(liveTheme, DIRTY_STORE_FIXTURE);
    const liveSnapshotBefore = await adapter.readThemeFiles(liveTheme.id);

    const scanResult = scanThemeFiles(liveSnapshotBefore, {
      themeId: liveTheme.id,
      themeName: liveTheme.name,
      themeRole: "main",
      installedAppSlugs: ["klaviyo"],
    });
    expect(scanResult.summary.residueFindings).toBeGreaterThan(0);

    // 2. Run before/after mobile PageSpeed checks with quota guard (Phase 2)
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify(PSI_MOBILE_BEFORE_CLEANUP), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(PSI_MOBILE_AFTER_CLEANUP), { status: 200 }),
      );
    const quotaGuard = new PageSpeedQuotaGuard({ dailyLimit: 100, perMinuteLimit: 10 });
    const history = new InMemoryPageSpeedHistoryStore();

    const beforePsi = await history.saveRun(
      "shop-acme",
      await runPageSpeedCheck("https://acme-goods.myshopify.com/", {
        label: "before_cleanup",
        quotaGuard,
        fetchFn: fetchMock,
      }),
    );

    // 3. Preview diff, apply strictly to duplicate theme, verify live untouched & rollback byte-identical (Phase 3)
    const preview = buildCleanupPreview(
      liveTheme.id,
      liveSnapshotBefore,
      scanResult.findings,
    );
    const dupTheme = await adapter.duplicateTheme(
      liveTheme.id,
      "Dawn Cleanup Preview",
    );
    const dupSnapshotBefore = await adapter.readThemeFiles(dupTheme.id);

    const execution = await applyCleanupToDuplicateTheme(
      adapter,
      preview,
      dupTheme,
    );
    expect(execution.status).toBe("APPLIED");
    expect(await adapter.readThemeFiles(liveTheme.id)).toEqual(liveSnapshotBefore);

    const afterPsi = await history.saveRun(
      "shop-acme",
      await runPageSpeedCheck("https://acme-goods.myshopify.com/?preview_theme_id=dup", {
        label: "after_cleanup",
        quotaGuard,
        fetchFn: fetchMock,
      }),
    );
    const psiImprovement = comparePageSpeedRuns(beforePsi, afterPsi);
    expect(psiImprovement.scoreDelta).toBe(24);
    expect(psiImprovement.removedApps).toEqual(["gorgias", "judgeme"]);

    // Verify byte-identical rollback on duplicate theme
    const rolledBack = await rollbackDuplicateTheme(adapter, execution, dupTheme);
    expect(rolledBack.status).toBe("ROLLED_BACK");
    expect(await adapter.readThemeFiles(dupTheme.id)).toEqual(dupSnapshotBefore);

    // 4. Build App Cost & ROI Ledger from CSV import (Phase 4)
    const csvCosts = parseAppCostsCsv(
      [
        "app_name,app_slug,monthly_cost_usd,attributed_revenue_usd,attribution_confidence,is_active",
        "Klaviyo,klaviyo,150,2400,high,true",
      ].join("\n"),
    );
    const ledgerReport = buildAppLedgerReport({
      shopDomain: "acme-goods.myshopify.com",
      generatedAt: "2026-11-28T01:00:00.000Z",
      scanResult,
      pageSpeedRun: beforePsi,
      costEntries: csvCosts,
    });
    expect(ledgerReport.totals.totalMonthlyCostCents).toBe(15000);

    // 5. Verify Regression Watch & White-Label Agency PDF parity (Phase 5)
    const regression = evaluatePerformanceRegression(afterPsi, beforePsi, {
      minScoreDrop: 8,
    });
    expect(regression.triggered).toBe(true);
    expect(regression.dropPoints).toBe(24);

    const pdfModel = buildAgencyReportModel(ledgerReport, {
      agencyName: "Apex Shopify Studio",
    });
    expect(pdfModel.ledgerTable.length).toBe(ledgerReport.rows.length);
    const pdfBuffer = await generateAgencyPdfBuffer(ledgerReport, {
      agencyName: "Apex Shopify Studio",
    });
    expect(pdfBuffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");

    // 6. Verify Billing Plans, Feature Gating & GDPR Webhook HMAC (Phase 6)
    expect(BILLING_PLANS.MONITORING.monthlyPriceUsd).toBe(19);
    expect(BILLING_PLANS.AGENCY.monthlyPriceUsd).toBe(79);
    expect(BILLING_PLANS.AGENCY.maxStores).toBe(10);
    expect(canUseFeature("FREE", "agency_pdf_report")).toBe(false);
    expect(canUseFeature("MONITORING", "duplicate_theme_cleanup")).toBe(true);
    expect(canUseFeature("AGENCY", "agency_pdf_report")).toBe(true);

    const subVars = buildSubscriptionVariables(
      "AGENCY",
      "https://themeledger.example.com/billing/confirm",
      true,
    );
    expect(subVars.price).toBe("79.00");

    const oneTimeVars = buildOneTimeCleanupVariables(
      "https://themeledger.example.com/billing/cleanup-confirm",
      true,
    );
    expect(oneTimeVars.price).toBe("149.00");

    const secret = "shpss_test_secret_123";
    const body = JSON.stringify({ shop_domain: "acme-goods.myshopify.com" });
    const validHmac = crypto
      .createHmac("sha256", secret)
      .update(body, "utf8")
      .digest("base64");
    expect(verifyShopifyWebhookHmac(body, validHmac, secret)).toBe(true);
    expect(verifyShopifyWebhookHmac(body, "invalid-hmac", secret)).toBe(false);
  });
});
