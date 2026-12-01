import { PDFDocument, rgb, degrees } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { displayDate, moveDate, recordsFor, validateBatches, validDate } from './model.js';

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

function drawCage(page, font, b) {
  for (const offset of [0, 279.8]) {
    const t = (value, x, top, w, h, size = 10) => textBox(page, font, value, x, top + offset, w, h, size);
    t(b.approvalNo, 249, 116, 116, 17, 10);
    t(b.cageNo, 407, 116, 100, 17, 10);
    t(b.strain, 121, 145, 95, 20, 8);
    t(b.maleCount, 269, 145, 12, 18, 9);
    t(b.femaleCount, 326, 145, 12, 18, 9);
    t(b.origin, 121, 179, 95, 18, 11);
    cageDate(page, font, moveDate(b), 407, 147 + offset, 99);
    cageDate(page, font, b.birthDate, 258, 181 + offset, 108);
    cageDate(page, font, b.expectedOutDate, 392, 189 + offset, 115);
    t(b.purpose, 121, 212, 244, 18, 10);
    t(b.investigator, 419, 212, 87, 18, 10);
    const notes = [b.femaleSource || b.femaleBirth ? `母：${parentString(b.femaleSource, b.femaleBirth)}` : '',
      b.maleSource || b.maleBirth ? `公：${parentString(b.maleSource, b.maleBirth)}` : '', b.special].filter(Boolean).join('\n');
    t(notes, 86, 256, 419, 48, 9.5);
    if (b.responsible) {
      // The original label is at the far right. Move the fillable name area left of it.
      mask(page, 365, 307 + offset, 141, 19);
      t(`負責人：${b.responsible}`, 366, 310, 139, 16, 10);
    }
  }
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

export async function generatePdf(batches, output = 'cage', loader = loadAsset) {
  validateBatches(batches, output);
  const types = output === 'both' ? ['cage', 'breeding'] : [output];
  const [fontBytes, ...templates] = await Promise.all([loader('fonts/NotoSerifTC.ttf'), ...types.map(t => loader(`templates/${t}.pdf`))]);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle('魚群表單'); doc.setProducer('FishCard'); doc.setCreator('FishCard');
  if (types.includes('breeding') && batches.some(b => b.deathSimulation?.simulated === true)) doc.setSubject('含模擬死亡資料；不代表實際死亡紀錄');
  const templateDocs = await Promise.all(templates.map(bytes => PDFDocument.load(bytes)));
  const jobs = [];
  for (const b of batches) {
    for (const [index, type] of types.entries()) {
      const source = templateDocs[index];
      const pages = await doc.copyPages(source, source.getPageIndices());
      pages.forEach(p => doc.addPage(p));
      jobs.push({ batch: b, type, pages });
    }
  }
  // copyPages flushes embedded resources. Embed after copying all templates.
  // Keep the full TrueType font: the fontkit CJK subset loses glyph outlines.
  const font = await doc.embedFont(fontBytes, { subset: false });
  for (const { batch: b, type, pages } of jobs) {
    if (type === 'cage') drawCage(pages[0], font, b); else drawBreeding(pages, font, b);
    const notice = [b.demo ? '示範資料' : '', type === 'breeding' && b.deathSimulation?.simulated === true ? '死亡數為模擬資料' : ''].filter(Boolean).join('｜');
    if (notice) for (const page of pages) {
      page.drawText(notice, { x: (page.getWidth() - font.widthOfTextAtSize(notice, 10)) / 2, y: 30, font, size: 10, color: rgb(.6, .32, .2) });
    }
  }
  return doc.save();
}
