import { describe, expect, it } from "vitest";
import {
  CleanupError,
  InMemoryThemeAdapter,
  applyCleanupToDuplicateTheme,
  buildCleanupPreview,
  rollbackDuplicateTheme,
} from "~/lib/cleanup";
import { scanThemeFiles } from "~/lib/scanner";
import { DIRTY_STORE_FIXTURE } from "../fixtures/dirty-store";

describe("Duplicate-theme cleanup, diff preview, and byte-identical rollback", () => {
  it("previews diffs, applies ONLY on a duplicate theme, leaves live untouched, and rolls back byte-identically", async () => {
    const adapter = new InMemoryThemeAdapter();
    const liveTheme = {
      id: "gid://shopify/OnlineStoreTheme/1001",
      name: "Dawn (Live)",
      role: "main" as const,
    };
    adapter.seedTheme(liveTheme, DIRTY_STORE_FIXTURE);

    const liveBefore = await adapter.readThemeFiles(liveTheme.id);

    // Scan live theme (read-only), marking Klaviyo as installed so only uninstalled residue is cleaned
    const scan = scanThemeFiles(liveBefore, {
      themeId: liveTheme.id,
      themeName: liveTheme.name,
      themeRole: "main",
      installedAppSlugs: ["klaviyo"],
    });

    const preview = buildCleanupPreview(liveTheme.id, liveBefore, scan.findings);

    expect(preview.totalFilesDeleted).toBe(3); // judgeme_core, pagefly.base.css, subscription-theme-footer
    expect(preview.totalFilesModified).toBeGreaterThanOrEqual(1); // layout/theme.liquid
    expect(preview.skippedFindings.some((s) => s.reason.includes("Klaviyo"))).toBe(true);

    // Verify unified diff preview is generated for layout/theme.liquid
    const layoutChange = preview.plannedChanges.find(
      (c) => c.filePath === "layout/theme.liquid",
    );
    expect(layoutChange?.unifiedDiff).toContain("--- a/layout/theme.liquid");
    expect(layoutChange?.unifiedDiff).toContain("-    {% render 'judgeme_core' %}");
    expect(layoutChange?.newContent).toContain("{{ content_for_header }}");
    expect(layoutChange?.newContent).toContain("{{ content_for_layout }}");
    expect(layoutChange?.newContent).toContain("static.klaviyo.com"); // Installed app preserved!

    // Clone to an unpublished duplicate theme
    const duplicateTheme = await adapter.duplicateTheme(
      liveTheme.id,
      "Dawn (ThemeLedger Cleanup Preview)",
    );
    const duplicateBefore = await adapter.readThemeFiles(duplicateTheme.id);

    // Apply cleanup on duplicate theme
    const execution = await applyCleanupToDuplicateTheme(
      adapter,
      preview,
      duplicateTheme,
    );
    expect(execution.status).toBe("APPLIED");
    expect(execution.duplicateThemeId).toBe(duplicateTheme.id);

    // Verify duplicate theme was actually cleaned
    const duplicateAfterApply = await adapter.readThemeFiles(duplicateTheme.id);
    expect(
      duplicateAfterApply.some((f) => f.path === "snippets/judgeme_core.liquid"),
    ).toBe(false);
    const cleanedLayout = duplicateAfterApply.find(
      (f) => f.path === "layout/theme.liquid",
    );
    expect(cleanedLayout?.content).not.toContain("{% render 'judgeme_core' %}");

    // Verify LIVE theme remained 100% untouched
    const liveAfterApply = await adapter.readThemeFiles(liveTheme.id);
    expect(liveAfterApply).toEqual(liveBefore);

    // Roll back duplicate theme -> MUST restore byte-identical files
    const rolledBack = await rollbackDuplicateTheme(
      adapter,
      execution,
      duplicateTheme,
    );
    expect(rolledBack.status).toBe("ROLLED_BACK");

    const duplicateAfterRollback = await adapter.readThemeFiles(duplicateTheme.id);
    expect(duplicateAfterRollback).toEqual(duplicateBefore);
  });

  it("refuses to apply cleanup directly on the live (main) theme", async () => {
    const adapter = new InMemoryThemeAdapter();
    const liveTheme = {
      id: "gid://shopify/OnlineStoreTheme/1001",
      name: "Dawn (Live)",
      role: "main" as const,
    };
    adapter.seedTheme(liveTheme, DIRTY_STORE_FIXTURE);

    const scan = scanThemeFiles(DIRTY_STORE_FIXTURE);
    const preview = buildCleanupPreview(liveTheme.id, DIRTY_STORE_FIXTURE, scan.findings);

    await expect(
      applyCleanupToDuplicateTheme(adapter, preview, liveTheme),
    ).rejects.toMatchObject({
      name: "CleanupError",
      code: "LIVE_THEME_FORBIDDEN",
    });
  });

  it("preserves CRLF line endings byte-identically across apply and rollback", async () => {
    const adapter = new InMemoryThemeAdapter();
    const crlfContent = [
      "<head>",
      "  {{ content_for_header }}",
      "  {% render 'judgeme_core' %}",
      "</head>",
    ].join("\r\n");

    const liveTheme = { id: "t-live", name: "Live", role: "main" as const };
    adapter.seedTheme(liveTheme, [{ path: "layout/theme.liquid", content: crlfContent }]);

    const dup = await adapter.duplicateTheme("t-live", "Dup");
    const files = await adapter.readThemeFiles("t-live");
    const scan = scanThemeFiles(files);
    const preview = buildCleanupPreview("t-live", files, scan.findings);

    const applied = await applyCleanupToDuplicateTheme(adapter, preview, dup);
    const afterApply = await adapter.readThemeFiles(dup.id);
    expect(afterApply[0]?.content).toBe(
      ["<head>", "  {{ content_for_header }}", "</head>"].join("\r\n"),
    );

    await rollbackDuplicateTheme(adapter, applied, dup);
    const afterRollback = await adapter.readThemeFiles(dup.id);
    expect(afterRollback[0]?.content).toBe(crlfContent);
  });

  it("never deletes first-party files even if a forged finding marks one safeToAutoRemove", () => {
    const forgedFinding = {
      id: "forged-1",
      signatureId: "forged",
      appSlug: "fake",
      appName: "Fake",
      category: "other" as const,
      confidence: "high" as const,
      matchType: "orphaned_file" as const,
      evidence: {
        file: "layout/theme.liquid",
        line: 1,
        endLine: 1,
        matchedSignature: "layout/theme.liquid",
        codeSnippet: "<!doctype html>",
      },
      reason: "forged",
      isOrphanedFile: true,
      appCurrentlyInstalled: false,
      safeToAutoRemove: true,
    };

    const preview = buildCleanupPreview("t-1", DIRTY_STORE_FIXTURE, [forgedFinding]);
    expect(preview.plannedChanges).toEqual([]);
    expect(preview.skippedFindings[0]?.reason).toContain("Protected first-party file");
  });
});
