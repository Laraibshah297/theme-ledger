import PDFDocument from "pdfkit";
import type { LedgerReportData } from "~/lib/ledger";

export interface AgencyBranding {
  agencyName: string;
  clientStoreName?: string;
  accentColor?: string;
  footerNote?: string;
}

export interface AgencyPdfDocumentModel {
  title: string;
  subtitle: string;
  brandName: string;
  generatedAt: string;
  kpis: Array<{ label: string; value: string }>;
  ledgerTable: Array<{
    appName: string;
    monthlyCost: string;
    attributedRevenue: string;
    speedCost: string;
    residueCount: string;
    verdict: string;
  }>;
  residueEvidence: Array<{
    appName: string;
    confidence: string;
    location: string;
    matchedSignature: string;
  }>;
  footerNote: string;
}

function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/**
 * Builds the deterministic, structured document model from the canonical LedgerReportData.
 * Both the PDF renderer and snapshot tests consume this exact model so UI and PDF stay in lockstep.
 */
export function buildAgencyReportModel(
  report: LedgerReportData,
  branding: AgencyBranding = { agencyName: "ThemeLedger" },
): AgencyPdfDocumentModel {
  const storeLabel = branding.clientStoreName ?? report.shopDomain;

  return {
    title: `${branding.agencyName} — App ROI & Speed Ledger`,
    subtitle: `Store: ${storeLabel} | Theme: ${report.themeName}`,
    brandName: branding.agencyName,
    generatedAt: report.generatedAt,
    kpis: [
      {
        label: "Mobile Speed Score",
        value:
          report.mobilePerformanceScore !== null
            ? `${report.mobilePerformanceScore} / 100`
            : "N/A",
      },
      {
        label: "Monthly App Spend",
        value: `${formatUsd(report.totals.totalMonthlyCostCents)}/mo`,
      },
      {
        label: "3rd-Party Blocking Time",
        value: `${report.totals.totalThirdPartyBlockingMs} ms`,
      },
      {
        label: "Leftover Residue Findings",
        value: String(report.totals.residueFindingsCount),
      },
    ],
    ledgerTable: report.rows.map((row) => ({
      appName: row.appName,
      monthlyCost: formatUsd(row.monthlyCostCents),
      attributedRevenue:
        row.attributedRevCents !== null
          ? `${formatUsd(row.attributedRevCents)} (${row.attributionConfidence})`
          : "Unattributed",
      speedCost: `${Math.round(row.transferBytes / 1024)} KB / ${row.blockingTimeMs} ms`,
      residueCount: String(row.residueFindingsCount),
      verdict: row.verdict,
    })),
    residueEvidence: report.residueFindings.map((finding) => ({
      appName: finding.appName,
      confidence: finding.confidence.toUpperCase(),
      location: `${finding.evidence.file}:${finding.evidence.line}`,
      matchedSignature: finding.evidence.matchedSignature,
    })),
    footerNote:
      branding.footerNote ??
      "Prepared with ThemeLedger. All residue cleanups are executed strictly on duplicate themes with byte-identical rollback.",
  };
}

/**
 * Renders a white-label Agency PDF report using pdfkit directly from LedgerReportData.
 */
export async function generateAgencyPdfBuffer(
  report: LedgerReportData,
  branding?: AgencyBranding,
): Promise<Buffer> {
  const model = buildAgencyReportModel(report, branding);
  const accentColor = branding?.accentColor ?? "#0F766E";

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 48,
      info: {
        Title: model.title,
        Author: model.brandName,
        Subject: `Shopify Theme Health & App ROI Report for ${report.shopDomain}`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Header
    doc.fillColor(accentColor).fontSize(20).text(model.title);
    doc.moveDown(0.25);
    doc.fillColor("#4B5563").fontSize(10).text(model.subtitle);
    doc.text(`Generated: ${model.generatedAt}`);
    doc.moveDown(1);

    // KPI Summary
    doc.fillColor("#111827").fontSize(13).text("Executive Summary");
    doc.moveDown(0.4);
    for (const kpi of model.kpis) {
      doc.fontSize(10).fillColor("#374151").text(`${kpi.label}: ${kpi.value}`);
    }
    doc.moveDown(1);

    // App ROI & Speed Ledger Table
    doc.fillColor("#111827").fontSize(13).text("App ROI & Speed Ledger");
    doc.moveDown(0.4);
    if (model.ledgerTable.length === 0) {
      doc.fontSize(10).fillColor("#6B7280").text("No third-party apps detected.");
    } else {
      for (const row of model.ledgerTable) {
        doc
          .fontSize(10)
          .fillColor("#111827")
          .text(
            `${row.appName} | Cost: ${row.monthlyCost} | Rev: ${row.attributedRevenue} | Speed: ${row.speedCost} | Residue: ${row.residueCount} | Verdict: ${row.verdict}`,
          );
      }
    }
    doc.moveDown(1);

    // Residue Findings with File/Line Evidence
    doc.fillColor("#111827").fontSize(13).text("Residue Findings (Evidence)");
    doc.moveDown(0.4);
    if (model.residueEvidence.length === 0) {
      doc
        .fontSize(10)
        .fillColor("#059669")
        .text("No leftover third-party residue detected.");
    } else {
      for (const item of model.residueEvidence) {
        doc
          .fontSize(9)
          .fillColor("#374151")
          .text(
            `[${item.confidence}] ${item.appName} at ${item.location} — matched: ${item.matchedSignature}`,
          );
      }
    }

    doc.moveDown(1.5);
    doc.fontSize(8).fillColor("#6B7280").text(model.footerNote);

    doc.end();
  });
}
