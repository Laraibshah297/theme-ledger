import { describe, expect, it } from "vitest";
import { evaluatePerformanceRegression } from "~/lib/alerts";
import { buildAppLedgerReport } from "~/lib/ledger";
import {
  InMemoryPageSpeedHistoryStore,
  parsePsiResponse,
} from "~/lib/pagespeed";
import { buildAgencyReportModel, generateAgencyPdfBuffer } from "~/lib/reports";
import { scanThemeFiles } from "~/lib/scanner";
import { DIRTY_STORE_FIXTURE } from "../fixtures/dirty-store";
import {
  PSI_MOBILE_AFTER_CLEANUP,
  PSI_MOBILE_BEFORE_CLEANUP,
} from "../fixtures/psi-mobile-response";

describe("Regression alerts & white-label Agency PDF reports", () => {
  it("triggers a critical regression alert when mobile score drops past threshold and identifies suspected apps", async () => {
    const store = new InMemoryPageSpeedHistoryStore();
    // Simulate a clean store (score 78) that then installs Gorgias + Judge.me and drops to 54
    const healthyRun = await store.saveRun(
      "shop-1",
      parsePsiResponse(PSI_MOBILE_AFTER_CLEANUP, {
        requestedUrl: "https://acme-goods.myshopify.com/",
      }),
    );
    const regressedRun = await store.saveRun(
      "shop-1",
      parsePsiResponse(PSI_MOBILE_BEFORE_CLEANUP, {
        requestedUrl: "https://acme-goods.myshopify.com/",
      }),
    );

    const evaluation = evaluatePerformanceRegression(healthyRun, regressedRun, {
      minScoreDrop: 8,
    });

    expect(evaluation.triggered).toBe(true);
    expect(evaluation.severity).toBe("critical");
    expect(evaluation.dropPoints).toBe(24);
    expect(evaluation.suspectedApps.map((a) => a.appSlug)).toEqual([
      "gorgias",
      "judgeme",
    ]);
    expect(evaluation.summaryMessage).toContain("Gorgias");

    // Reverse direction (improvement from 54 -> 78) must NOT trigger an alert
    const improvement = evaluatePerformanceRegression(regressedRun, healthyRun);
    expect(improvement.triggered).toBe(false);
    expect(improvement.severity).toBe("none");
  });

  it("renders the exact same data in the Agency PDF report model as the UI and produces a valid PDF binary", async () => {
    const scanResult = scanThemeFiles(DIRTY_STORE_FIXTURE, {
      themeId: "gid://shopify/OnlineStoreTheme/1001",
      themeName: "Dawn (Live)",
      themeRole: "main",
      installedAppSlugs: ["klaviyo"],
    });
    const pageSpeedRun = parsePsiResponse(PSI_MOBILE_BEFORE_CLEANUP, {
      requestedUrl: "https://acme-goods.myshopify.com/",
    });

    const report = buildAppLedgerReport({
      shopDomain: "acme-goods.myshopify.com",
      generatedAt: "2026-11-28T00:45:00.000Z",
      scanResult,
      pageSpeedRun,
      costEntries: [
        {
          appSlug: "klaviyo",
          appName: "Klaviyo",
          monthlyCostCents: 15000,
          attributedRevCents: 210000,
          attributionConfidence: "high",
          isActive: true,
        },
      ],
    });

    const model = buildAgencyReportModel(report, {
      agencyName: "Northstar Commerce Agency",
      clientStoreName: "Acme Goods",
    });

    // Report snapshot / UI parity assertions
    expect(model.title).toBe("Northstar Commerce Agency — App ROI & Speed Ledger");
    expect(model.kpis).toEqual([
      { label: "Mobile Speed Score", value: "54 / 100" },
      { label: "Monthly App Spend", value: "$150.00/mo" },
      { label: "3rd-Party Blocking Time", value: "590 ms" },
      {
        label: "Leftover Residue Findings",
        value: String(report.totals.residueFindingsCount),
      },
    ]);
    expect(model.ledgerTable.length).toBe(report.rows.length);
    expect(model.residueEvidence.length).toBe(report.residueFindings.length);

    // Generate actual PDF binary using pdfkit
    const pdfBuffer = await generateAgencyPdfBuffer(report, {
      agencyName: "Northstar Commerce Agency",
      clientStoreName: "Acme Goods",
    });

    expect(Buffer.isBuffer(pdfBuffer)).toBe(true);
    expect(pdfBuffer.length).toBeGreaterThan(1000);
    expect(pdfBuffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });
});
