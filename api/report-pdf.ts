import type { IncomingMessage, ServerResponse } from "node:http";
import PDFDocument from "pdfkit";

interface ReportPayload {
  agencyName: string;
  clientStoreName: string;
  themeName: string;
  generatedAt: string;
  mobilePerformanceScore: number | null;
  totalMonthlyCostCents: number;
  totalThirdPartyBlockingMs: number;
  residueFindingsCount: number;
  rows: Array<{
    appName: string;
    monthlyCostCents: number;
    attributedRevCents: number | null;
    attributionConfidence: string;
    transferBytes: number;
    blockingTimeMs: number;
    residueFindingsCount: number;
    verdict: string;
  }>;
  residueEvidence: Array<{
    appName: string;
    confidence: string;
    file: string;
    line: number;
    matchedSignature: string;
  }>;
}

function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function buildDefaultDemoPayload(agencyName: string, clientStoreName: string): ReportPayload {
  return {
    agencyName,
    clientStoreName,
    themeName: "Dawn (Production)",
    generatedAt: new Date().toISOString(),
    mobilePerformanceScore: 54,
    totalMonthlyCostCents: 22000,
    totalThirdPartyBlockingMs: 590,
    residueFindingsCount: 11,
    rows: [
      {
        appName: "Gorgias Helpdesk & Chat",
        monthlyCostCents: 0,
        attributedRevCents: null,
        attributionConfidence: "low",
        transferBytes: 148000,
        blockingTimeMs: 290,
        residueFindingsCount: 1,
        verdict: "remove_residue",
      },
      {
        appName: "Judge.me Product Reviews",
        monthlyCostCents: 0,
        attributedRevCents: null,
        attributionConfidence: "low",
        transferBytes: 64200,
        blockingTimeMs: 95,
        residueFindingsCount: 4,
        verdict: "remove_residue",
      },
      {
        appName: "Klaviyo",
        monthlyCostCents: 15000,
        attributedRevCents: 210000,
        attributionConfidence: "high",
        transferBytes: 96500,
        blockingTimeMs: 140,
        residueFindingsCount: 0,
        verdict: "healthy",
      },
      {
        appName: "Privy Popups",
        monthlyCostCents: 7000,
        attributedRevCents: 4000,
        attributionConfidence: "medium",
        transferBytes: 0,
        blockingTimeMs: 0,
        residueFindingsCount: 0,
        verdict: "review_roi",
      },
    ],
    residueEvidence: [
      {
        appName: "Judge.me Product Reviews",
        confidence: "HIGH",
        file: "layout/theme.liquid",
        line: 12,
        matchedSignature: "{% render 'judgeme_core' %}",
      },
      {
        appName: "PageFly Page Builder",
        confidence: "HIGH",
        file: "assets/pagefly.base.css",
        line: 1,
        matchedSignature: "assets/pagefly.base.css",
      },
      {
        appName: "Gorgias Helpdesk & Chat",
        confidence: "HIGH",
        file: "layout/theme.liquid",
        line: 25,
        matchedSignature: "config.gorgias.chat/gorgias-chat-bundle-loader.js",
      },
    ],
  };
}

function renderPdfBuffer(data: ReportPayload): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 48,
      info: {
        Title: `${data.agencyName} — App ROI & Speed Ledger`,
        Author: data.agencyName,
        Subject: `Shopify Theme Health & App ROI Report for ${data.clientStoreName}`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fillColor("#0F766E").fontSize(20).text(`${data.agencyName} — App ROI & Speed Ledger`);
    doc.moveDown(0.25);
    doc
      .fillColor("#4B5563")
      .fontSize(10)
      .text(`Store: ${data.clientStoreName} | Theme: ${data.themeName}`);
    doc.text(`Generated: ${data.generatedAt}`);
    doc.moveDown(1);

    doc.fillColor("#111827").fontSize(13).text("Executive Summary");
    doc.moveDown(0.4);
    doc
      .fontSize(10)
      .fillColor("#374151")
      .text(
        `Mobile Speed Score: ${
          data.mobilePerformanceScore !== null ? `${data.mobilePerformanceScore} / 100` : "N/A"
        }`,
      );
    doc.text(`Monthly App Spend: ${formatUsd(data.totalMonthlyCostCents)}/mo`);
    doc.text(`3rd-Party Blocking Time: ${data.totalThirdPartyBlockingMs} ms`);
    doc.text(`Leftover Residue Findings: ${data.residueFindingsCount}`);
    doc.moveDown(1);

    doc.fillColor("#111827").fontSize(13).text("App ROI & Speed Ledger");
    doc.moveDown(0.4);
    for (const row of data.rows) {
      const revText =
        row.attributedRevCents !== null
          ? `${formatUsd(row.attributedRevCents)} (${row.attributionConfidence})`
          : "Unattributed";
      doc
        .fontSize(10)
        .fillColor("#111827")
        .text(
          `${row.appName} | Cost: ${formatUsd(row.monthlyCostCents)} | Rev: ${revText} | Speed: ${Math.round(row.transferBytes / 1024)} KB / ${row.blockingTimeMs} ms | Residue: ${row.residueFindingsCount} | Verdict: ${row.verdict}`,
        );
    }
    doc.moveDown(1);

    doc.fillColor("#111827").fontSize(13).text("Residue Findings (Evidence)");
    doc.moveDown(0.4);
    for (const item of data.residueEvidence) {
      doc
        .fontSize(9)
        .fillColor("#374151")
        .text(
          `[${item.confidence}] ${item.appName} at ${item.file}:${item.line} — matched: ${item.matchedSignature}`,
        );
    }

    doc.moveDown(1.5);
    doc
      .fontSize(8)
      .fillColor("#6B7280")
      .text(
        "Prepared with ThemeLedger. All residue cleanups are executed strictly on duplicate themes with byte-identical rollback.",
      );

    doc.end();
  });
}

/**
 * Vercel Serverless Function: GET /api/report-pdf
 * Generates a live white-label Agency PDF report via pdfkit.
 */
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  try {
    const url = new URL(req.url ?? "/api/report-pdf", "https://theme-ledger.vercel.app");
    const agencyName = url.searchParams.get("agency") || "ThemeLedger Agency";
    const clientStoreName = url.searchParams.get("store") || "acme-goods.myshopify.com";

    const payload = buildDefaultDemoPayload(agencyName, clientStoreName);
    const pdf = await renderPdfBuffer(payload);

    res.statusCode = 200;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'attachment; filename="themeledger-report.pdf"');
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
