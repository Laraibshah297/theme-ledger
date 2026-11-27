import type { ThemeFile } from "~/lib/scanner";
import { CleanupError, type ThemeMutationAdapter, type ThemeTarget } from "./types";

/**
 * Deterministic in-memory theme adapter for unit, rollback, and E2E tests.
 * Stores separate file maps per themeId so live vs duplicate isolation is verified.
 */
export class InMemoryThemeAdapter implements ThemeMutationAdapter {
  private readonly themes = new Map<
    string,
    { target: ThemeTarget; files: Map<string, string> }
  >();
  private seq = 100;

  seedTheme(target: ThemeTarget, files: ThemeFile[]): void {
    this.themes.set(target.id, {
      target,
      files: new Map(files.map((f) => [f.path.replace(/\\/g, "/"), f.content])),
    });
  }

  getThemeTarget(themeId: string): ThemeTarget | undefined {
    return this.themes.get(themeId)?.target;
  }

  async duplicateTheme(sourceThemeId: string, newName: string): Promise<ThemeTarget> {
    const source = this.themes.get(sourceThemeId);
    if (!source) {
      throw new Error(`Source theme "${sourceThemeId}" not found.`);
    }
    this.seq += 1;
    const duplicateTarget: ThemeTarget = {
      id: `gid://shopify/OnlineStoreTheme/dup-${this.seq}`,
      name: newName,
      role: "unpublished",
    };
    this.themes.set(duplicateTarget.id, {
      target: duplicateTarget,
      files: new Map(source.files),
    });
    return duplicateTarget;
  }

  async readThemeFiles(themeId: string): Promise<ThemeFile[]> {
    const entry = this.themes.get(themeId);
    if (!entry) throw new Error(`Theme "${themeId}" not found.`);
    return Array.from(entry.files.entries())
      .map(([path, content]) => ({ path, content }))
      .sort((a, b) => a.path.localeCompare(b.path));
  }

  async upsertThemeFile(
    theme: ThemeTarget,
    filePath: string,
    content: string,
  ): Promise<void> {
    if (theme.role === "main") {
      throw new CleanupError(
        "LIVE_THEME_FORBIDDEN",
        "Adapter blocked write to live (main) theme.",
      );
    }
    const entry = this.themes.get(theme.id);
    if (!entry) throw new Error(`Theme "${theme.id}" not found.`);
    entry.files.set(filePath.replace(/\\/g, "/"), content);
  }

  async deleteThemeFile(theme: ThemeTarget, filePath: string): Promise<void> {
    if (theme.role === "main") {
      throw new CleanupError(
        "LIVE_THEME_FORBIDDEN",
        "Adapter blocked delete on live (main) theme.",
      );
    }
    const entry = this.themes.get(theme.id);
    if (!entry) throw new Error(`Theme "${theme.id}" not found.`);
    entry.files.delete(filePath.replace(/\\/g, "/"));
  }
}
