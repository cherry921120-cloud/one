// A4 landscape, matching the approved four-card sample (points).
export const CAGE_SHEET = { width: 842, height: 595, cardsPerPage: 4 };
export const CAGE_CROP = { x: 72, top: 75, width: 440, height: 258 };
export const CAGE_TEMPLATE_OFFSET = 279.8;

export function cageSlots() {
  const mm = 72 / 25.4, margin = 10 * mm, gap = 8 * mm;
  const width = (CAGE_SHEET.width - 2 * margin - gap) / 2;
  const cellHeight = (CAGE_SHEET.height - 2 * margin - gap) / 2;
  const height = width * CAGE_CROP.height / CAGE_CROP.width;
  return Array.from({ length: CAGE_SHEET.cardsPerPage }, (_, slot) => ({
    x: margin + (slot % 2) * (width + gap),
    top: margin + Math.floor(slot / 2) * (cellHeight + gap) + (cellHeight - height) / 2,
    width, height,
  }));
}
