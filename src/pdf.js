import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { displayDate, moveDate, recordsFor, validateBatches, validDate, countText } from './model.js';
import { CAGE_SHEET, CAGE_CROP, CAGE_TEMPLATE_OFFSET, cageSlots } from './cage-layout.js';

const cached = new Map();
export async function loadAsset(path) {
  if (!cached.has(path)) cached.set(path, fetch(`${import.meta.env.BASE_URL}${path}`).then(r => {
    if (!r.ok) throw new Error('表格或中文字型載入失敗，請確認網路後再試。');
    return r.arrayBuffer();
  }).catch(e => { cached.delete(path); throw e; }));
  return cached.get(path);
}

function wrap(text, font, size, width) {
  const result = [];
  for (const source of String(text || '').split('\n')) {
    let line = '';
    for (const character of source) {
      if (line && font.widthOfTextAtSize(line + character, size) > width) { result.push(line); line = ''; }
      line += character;
    }
    result.push(line);
  }
  return result;
}

function textBox(page, font, text, x, top, width, height, size = 10, options = {}) {
  if (text === '' || text == null) return;
  const value = String(text).replace(/[\u0000-\u0008\u000b-\u001f]/g, '');
  if (font.latinFont && /^[\x20-\x7e\n]*$/.test(value)) font = font.latinFont;
  let fontSize = size, lines = wrap(value, font, fontSize, width);
  while ((lines.length * fontSize * 1.24 > height) && fontSize > 6.5) {
    fontSize -= 0.25; lines = wrap(value, font, fontSize, width);
  }
  if (lines.length * fontSize * 1.24 > height) throw new Error('有欄位文字太長，請縮短後再匯出，以免超出原表格。');
  lines.forEach((line, i) => page.drawText(line, {
    x: options.center ? x + Math.max(0, (width - font.widthOfTextAtSize(line, fontSize)) / 2) : x,
    y: page.getHeight() - top - fontSize - i * fontSize * 1.24,
    size: fontSize, font, color: rgb(.05, .05, .05),
  }));
}

function mask(page, x, top, width, height) {
  page.drawRectangle({ x, y: page.getHeight() - top - height, width, height, color: rgb(1, 1, 1) });
}

function cageDate(page, font, value, x, top, width) {
  if (!validDate(value)) return;
  mask(page, x, top, width, 13);
  const [y, m, d] = value.split('-');
  textBox(page, font, `${m}(M) ${d}(D) ${y}(Y)`, x, top, width, 13, 7.6);
}

function parentString(source, born) {
  return source ? `${source}${validDate(born) ? `（出生 ${displayDate(born)}）` : ''}` : (validDate(born) ? `出生 ${displayDate(born)}` : '');
}

function prepareCage(page, font) {
  for (const offset of [0, CAGE_TEMPLATE_OFFSET]) {
    // Merge only the old count cells; retain the surrounding row and column borders.
    mask(page, 220.4, 136.4 + offset, 148, 32.5);
    for (const top of [137.2, 168.1]) page.drawLine({
      start: { x: 220.4, y: page.getHeight() - top - offset },
      end: { x: 368.4, y: page.getHeight() - top - offset }, thickness: .75, color: rgb(0, 0, 0),
    });
    textBox(page, font, '隻數：', 223, 143 + offset, 40, 18, 12);
    // Reserve two lines inside the existing frame, with room to sign on the right.
    mask(page, 296, 290 + offset, 211, 36);
    textBox(page, font, '負責人：', 300, 292 + offset, 49, 18, 12);
    textBox(page, font, '聯絡電話：33662505', 300, 310 + offset, 206, 18, 12);
  }
}

function drawCage(page, font, b, offset = 0) {
    const t = (value, x, top, w, h, size = 10) => textBox(page, font, value, x, top + offset, w, h, size);
    t(b.approvalNo, 249, 116, 116, 17, 10);
    t(b.cageNo, 407, 116, 100, 17, 10);
    t(b.strain, 121, 145, 95, 20, 8);
    t(countText(b), 264, 145, 100, 18, 11);
    t(b.origin, 121, 179, 95, 18, 11);
    cageDate(page, font, moveDate(b), 407, 147 + offset, 99);
    cageDate(page, font, b.birthDate, 258, 181 + offset, 108);
    cageDate(page, font, b.expectedOutDate, 392, 189 + offset, 115);
    t(b.purpose, 121, 212, 244, 18, 10);
    t(b.investigator, 419, 212, 87, 18, 10);
    const notes = [b.femaleSource || b.femaleBirth ? `母：${parentString(b.femaleSource, b.femaleBirth)}` : '',
      b.maleSource || b.maleBirth ? `公：${parentString(b.maleSource, b.maleBirth)}` : '', b.special].filter(Boolean).join('\n');
    t(notes, 86, 256, 419, 32, 9.5);
    t(b.responsible, 350, 292, 156, 16, 10);
    if (b.demo) t('示範資料', 73, 82, 32, 11, 7.5);
}

function markDemoBreedingTitle(pages, font) {
  const label = '動物繁殖紀錄表（示範）';
  mask(pages[0], 199, 61, 199, 26);
  textBox(pages[0], font, label, 170, 65, 255, 20, 14, { center: true });
  for (const page of pages.slice(1)) textBox(page, font, label, 170, 25, 255, 18, 10, { center: true });
}

function drawBreeding(pages, font, b) {
  const p = pages[0];
  if (b.species && b.species !== '斑馬魚') { mask(p, 84.2, 91, 113, 16); textBox(p, font, b.species, 85, 93, 110, 15, 10); }
  if (!b.species) mask(p, 84.2, 91, 113, 16);
  textBox(p, font, b.origin, 258, 93, 116, 16, 11);
  textBox(p, font, b.planNo, 449, 93, 87, 16, 10);
  textBox(p, font, parentString(b.maleSource, b.maleBirth), 134, 120, 400, 18, 10.5);
  textBox(p, font, parentString(b.femaleSource, b.femaleBirth), 137, 146, 398, 18, 10.5);
  textBox(p, font, displayDate(b.birthDate), 173, 172, 220, 18, 11);
  textBox(p, font, b.breeder, 137, 198, 398, 18, 11);
  const records = recordsFor(b);
  for (const [i, r] of records.entries()) {
    const page = pages[i < 20 ? 0 : 1];
    const top = (i < 20 ? 260.3 + i * 25.65 : 57 + (i - 20) * 25.65) + 6;
    textBox(page, font, displayDate(r.date), 60, top, 90, 16, 10);
    textBox(page, font, r.food, 157, top, 89, 16, 10.5);
    if (r.death !== '' && r.death != null) textBox(page, font, `${r.death}隻`, 253, top, 89, 16, 10.5);
    textBox(page, font, displayDate(r.rackDate), 446, top, 89, 16, 10);
    // The original remarks column is deliberately kept blank.
  }
}

async function packCageSheets(source, cagePageCount) {
  // Flush shared fonts before embedding the filled original cards as vector forms.
  await source.flush();
  const result = await PDFDocument.create(), cards = [], boxes = [];
  for (let index = 0; index < cagePageCount * 2; index++) {
    const page = source.getPage(Math.floor(index / 2));
    const top = CAGE_CROP.top + (index % 2) * CAGE_TEMPLATE_OFFSET;
    cards.push(page);
    boxes.push({ left: CAGE_CROP.x, right: CAGE_CROP.x + CAGE_CROP.width,
      top: page.getHeight() - top, bottom: page.getHeight() - top - CAGE_CROP.height });
  }
  // Embed in one call so all cards share the same copied font resources.
  const embedded = await result.embedPages(cards, boxes);
  for (let index = 0; index < embedded.length; index += CAGE_SHEET.cardsPerPage) {
    const page = result.addPage([CAGE_SHEET.width, CAGE_SHEET.height]);
    cageSlots().forEach((slot, offset) => page.drawPage(embedded[index + offset], {
      x: slot.x, y: CAGE_SHEET.height - slot.top - slot.height, width: slot.width, height: slot.height,
    }));
  }
  const breedingIndices = source.getPageIndices().slice(cagePageCount);
  if (breedingIndices.length) (await result.copyPages(source, breedingIndices)).forEach(page => result.addPage(page));
  return result;
}

export async function generatePdf(batches, output = 'cage', loader = loadAsset) {
  validateBatches(batches, output);
  const types = output === 'both' ? ['cage', 'breeding'] : [output];
  const [fontBytes, ...templates] = await Promise.all([loader('fonts/NotoSerifTC.ttf'), ...types.map(t => loader(`templates/${t}.pdf`))]);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const templateDocs = await Promise.all(templates.map(bytes => PDFDocument.load(bytes)));
  const jobs = [];
  const templatesByType = Object.fromEntries(types.map((type, index) => [type, templateDocs[index]]));
  if (types.includes('cage')) {
    // Always prepare four complete forms per output sheet, including unused slots.
    const slots = Math.ceil(batches.length / CAGE_SHEET.cardsPerPage) * CAGE_SHEET.cardsPerPage;
    for (let i = 0; i < slots; i += 2) {
      const source = templatesByType.cage;
      const pages = await doc.copyPages(source, source.getPageIndices());
      pages.forEach(p => doc.addPage(p));
      jobs.push({ type: 'cage', pages, cards: batches.slice(i, i + 2) });
    }
  }
  if (types.includes('breeding')) {
    for (const b of batches) {
      const source = templatesByType.breeding;
      const pages = await doc.copyPages(source, source.getPageIndices());
      pages.forEach(p => doc.addPage(p));
      jobs.push({ batch: b, type: 'breeding', pages });
    }
  }
  // copyPages flushes embedded resources. Embed after copying all templates.
  // Keep the full TrueType font: the fontkit CJK subset loses glyph outlines.
  const font = await doc.embedFont(fontBytes, { subset: false });
  font.latinFont = await doc.embedFont(StandardFonts.TimesRoman);
  for (const { batch: b, type, pages, cards } of jobs) {
    if (type === 'cage') {
      prepareCage(pages[0], font);
      cards.forEach((card, slot) => drawCage(pages[0], font, card, slot * CAGE_TEMPLATE_OFFSET));
    } else {
      drawBreeding(pages, font, b);
      if (b.demo) markDemoBreedingTitle(pages, font);
    }
  }
  const cagePageCount = 2 * Math.ceil(batches.length / CAGE_SHEET.cardsPerPage);
  const result = types.includes('cage') ? await packCageSheets(doc, cagePageCount) : doc;
  result.setTitle('魚群表單'); result.setProducer('FishCard'); result.setCreator('FishCard');
  if (types.includes('breeding') && batches.some(b => b.deathSimulation?.simulated === true)) result.setSubject('含模擬死亡資料；不代表實際死亡紀錄');
  return result.save();
}
