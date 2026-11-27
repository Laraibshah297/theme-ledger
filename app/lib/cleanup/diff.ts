/**
 * Generates a readable, deterministic unified diff between original and modified file contents.
 */
export function createUnifiedDiff(
  filePath: string,
  originalContent: string,
  newContent: string | null,
): string {
  const oldLines = originalContent.split(/\r?\n/);

  if (newContent === null) {
    const body = oldLines.map((line) => `-${line}`).join("\n");
    return [
      `--- a/${filePath}`,
      `+++ /dev/null`,
      `@@ -1,${oldLines.length} +0,0 @@`,
      body,
    ].join("\n");
  }

  const newLines = newContent.split(/\r?\n/);
  const hunks: string[] = [];

  // Emit line-by-line context diff (our cleanup only removes specific residue lines)
  let oldIdx = 0;
  let newIdx = 0;
  const diffLines: string[] = [];

  while (oldIdx < oldLines.length || newIdx < newLines.length) {
    const oldLine = oldLines[oldIdx];
    const newLine = newLines[newIdx];

    if (oldLine === newLine) {
      diffLines.push(` ${oldLine ?? ""}`);
      oldIdx += 1;
      newIdx += 1;
    } else if (oldIdx < oldLines.length) {
      diffLines.push(`-${oldLine ?? ""}`);
      oldIdx += 1;
    } else {
      diffLines.push(`+${newLine ?? ""}`);
      newIdx += 1;
    }
  }

  hunks.push(`@@ -1,${oldLines.length} +1,${newLines.length} @@`);
  hunks.push(...diffLines);

  return [`--- a/${filePath}`, `+++ b/${filePath}`, ...hunks].join("\n");
}
