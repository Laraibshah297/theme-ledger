import type { IncomingMessage, ServerResponse } from "node:http";
import { buildAppLedgerReport } from "../app/lib/ledger/calculator";
import { parsePsiResponse } from "../app/lib/pagespeed/attribution";
import { generateAgencyPdfBuffer } from "../app/lib/reports/pdf-report";
import { scanThemeFiles } from "../app/lib/scanner/scanner";
import { DIRTY_STORE_FIXTURE } from "../tests/fixtures/dirty-store";
import { PSI_MOBILE_BEFORE_CLEANUP } from "../tests/fixtures/psi-mobile-response";

/**
 * Vercel Serverless Function: GET /api/report-pdf
 * Generates a live white-label Agency PDF report via pdfkit from the canonical LedgerReportData.
 */
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  try {
    const url = new URL(req.url ?? "/api/report-pdf", "https://themeledger.vercel.app");
    const agencyName = url.searchParams.get("agency") || "ThemeLedger Agency";
    const clientStoreName = url.searchParams.get("store") || "acme-goods.myshopify.com";

    const scanResult = scanThemeFiles(DIRTY_STORE_FIXTURE, {
      themeId: "gid://shopify/OnlineStoreTheme/1001",
      themeName: "Dawn (Production)",
      themeRole: "main",
      installedAppSlugs: ["klaviyo"],
    });

    const pageSpeedRun = parsePsiResponse(PSI_MOBILE_BEFORE_CLEANUP, {
      requestedUrl: `https://${clientStoreName}/`,
      strategy: "mobile",
    });

    const report = buildAppLedgerReport({
      shopDomain: clientStoreName,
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
        {
          appSlug: "privy",
          appName: "Privy Popups",
          monthlyCostCents: 7000,
          attributedRevCents: 4000,
          attributionConfidence: "medium",
          isActive: true,
        },
      ],
    });

    const pdf = await generateAgencyPdfBuffer(report, {
      agencyName,
      clientStoreName,
    });

    res.statusCode = 200;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="themeledger-report.pdf"`,
    );
    res.setHeader("Cache-Control", "no-store");
    res.end(pdf);
  } catch (error) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Failed to generate PDF",
      }),
    );
  }
}
