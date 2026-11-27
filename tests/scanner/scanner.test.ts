import { describe, expect, it } from "vitest";
import { scanThemeFiles } from "~/lib/scanner";
import { DIRTY_STORE_FIXTURE } from "../fixtures/dirty-store";

describe("ThemeLedger residue scanner", () => {
  it("detects known app residue, dedicated files, and heuristics with accurate line evidence", () => {
    const result = scanThemeFiles(DIRTY_STORE_FIXTURE, {
      themeId: "gid://shopify/OnlineStoreTheme/2001",
      themeName: "Dawn (Production)",
      themeRole: "main",
    });

    // Verify all expected known apps were detected
    const slugs = new Set(result.findings.map((f) => f.appSlug));
    expect(slugs.has("klaviyo")).toBe(true);
    expect(slugs.has("judgeme")).toBe(true);
    expect(slugs.has("loox")).toBe(true);
    expect(slugs.has("pagefly")).toBe(true);
    expect(slugs.has("recharge")).toBe(true);
    expect(slugs.has("gorgias")).toBe(true);

    // Verify heuristic detections
    expect(slugs.has("unknown:cdn.unknown-upsell-app.example")).toBe(true);
    expect(slugs.has("unknown-app-comment")).toBe(true);
    expect(slugs.has("orphan-snippet:legacy-promo-wheel")).toBe(true);

    // Verify exact line numbers in layout/theme.liquid
    const klaviyoFinding = result.findings.find(
      (f) => f.appSlug === "klaviyo" && f.evidence.file === "layout/theme.liquid",
    );
    expect(klaviyoFinding).toBeDefined();
    expect(klaviyoFinding?.evidence.line).toBe(10);
    expect(klaviyoFinding?.confidence).toBe("high");
    expect(klaviyoFinding?.evidence.matchedSignature).toContain("static.klaviyo.com");
    expect(klaviyoFinding?.evidence.codeSnippet).toContain("klaviyo.js");

    const judgemeRender = result.findings.find(
      (f) =>
        f.signatureId === "sig-judgeme:judgeme-render" &&
        f.evidence.file === "layout/theme.liquid",
    );
    expect(judgemeRender?.evidence.line).toBe(12);
    expect(judgemeRender?.confidence).toBe("high");
    expect(judgemeRender?.safeToAutoRemove).toBe(true);

    // Verify dedicated orphaned app files are flagged
    const orphanedFiles = result.findings
      .filter((f) => f.isOrphanedFile)
      .map((f) => f.evidence.file);
    expect(orphanedFiles).toContain("snippets/judgeme_core.liquid");
    expect(orphanedFiles).toContain("assets/pagefly.base.css");
    expect(orphanedFiles).toContain("snippets/subscription-theme-footer.liquid");
    expect(orphanedFiles).toContain("snippets/legacy-promo-wheel.liquid");

    // Every single finding must carry complete evidence and valid confidence
    for (const finding of result.findings) {
      expect(["high", "medium", "low"]).toContain(finding.confidence);
      expect(finding.evidence.file.length).toBeGreaterThan(0);
      expect(finding.evidence.line).toBeGreaterThanOrEqual(1);
      expect(finding.evidence.endLine).toBeGreaterThanOrEqual(finding.evidence.line);
      expect(finding.evidence.matchedSignature.length).toBeGreaterThan(0);
      expect(finding.evidence.codeSnippet.length).toBeGreaterThan(0);
      expect(finding.reason.length).toBeGreaterThan(0);
    }

    // Heuristics must NEVER be marked safeToAutoRemove
    const heuristicFindings = result.findings.filter((f) =>
      f.signatureId.startsWith("heuristic-"),
    );
    expect(heuristicFindings.length).toBe(3);
    for (const h of heuristicFindings) {
      expect(h.safeToAutoRemove).toBe(false);
    }
  });

  it("distinguishes currently installed apps from uninstalled residue", () => {
    const result = scanThemeFiles(DIRTY_STORE_FIXTURE, {
      installedAppSlugs: ["klaviyo", "gorgias"],
    });

    const klaviyoFindings = result.findings.filter((f) => f.appSlug === "klaviyo");
    expect(klaviyoFindings.length).toBeGreaterThan(0);
    for (const f of klaviyoFindings) {
      expect(f.appCurrentlyInstalled).toBe(true);
      expect(f.safeToAutoRemove).toBe(false);
    }

    const judgemeFindings = result.findings.filter((f) => f.appSlug === "judgeme");
    expect(judgemeFindings.length).toBeGreaterThan(0);
    for (const f of judgemeFindings) {
      expect(f.appCurrentlyInstalled).toBe(false);
    }

    expect(result.summary.activeAppFindings).toBe(2); // klaviyo + gorgias
    expect(result.summary.residueFindings).toBe(
      result.summary.totalFindings - result.summary.activeAppFindings,
    );
  });

  it("allows disabling heuristics while keeping known signature detection", () => {
    const result = scanThemeFiles(DIRTY_STORE_FIXTURE, {
      enableHeuristics: false,
    });

    const heuristicFindings = result.findings.filter((f) =>
      f.signatureId.startsWith("heuristic-"),
    );
    expect(heuristicFindings).toEqual([]);
    expect(result.findings.some((f) => f.appSlug === "judgeme")).toBe(true);
  });

  it("is deterministic and does not mutate input theme files", () => {
    const snapshotBefore = JSON.stringify(DIRTY_STORE_FIXTURE);
    const run1 = scanThemeFiles(DIRTY_STORE_FIXTURE);
    const run2 = scanThemeFiles(DIRTY_STORE_FIXTURE);

    expect(JSON.stringify(DIRTY_STORE_FIXTURE)).toBe(snapshotBefore);
    expect(run1.findings).toEqual(run2.findings);
    expect(run1.summary).toEqual(run2.summary);
  });
});
