/**
 * Where the Mushaf page sits across the reader (2026-12-07): the same rule as quranReader.css
 * (.dithar-mushaf-leaf[data-leaf-side]), for what the reader draws level with the page (its head).
 *
 * The leaves' side keeps at least [leafEdges] px; when the screen is wider than the page (a tablet,
 * an iPad), the page is centred — the same place on every page, right-hand or left-hand. On a phone
 * the page fills the width: [leafEdges] at the leaves' side, the rest (the slim margin) at the other,
 * exactly as before.
 */
export function mushafPageGaps(areaWidth: number, sheetWidth: number, leaves: "left" | "right", leafEdges: number): { left: number; right: number } {
  const spare = Math.max(0, areaWidth - sheetWidth);
  const atLeaves = Math.max(leafEdges, spare / 2);
  const other = Math.max(0, spare - atLeaves);
  return leaves === "left" ? { left: atLeaves, right: other } : { left: other, right: atLeaves };
}
