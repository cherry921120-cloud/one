import test from 'node:test';
import assert from 'node:assert/strict';
import { contrastGray, adaptiveInk, normalizeLabelText, rankReadings, agreedFields } from '../src/ocr-processing.js';
import { extractDate, parseLabel, newBatch, makeDraft, readDraft } from '../src/model.js';

test('低對比色紙增強與去背景保留暗色筆畫，平坦背景保持白色', () => {
  const w = 40, h = 30, rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const p = (y * w + x) * 4, ink = x >= 15 && x <= 19 && y >= 8 && y <= 22;
    rgba[p] = ink ? 80 : 145; rgba[p + 1] = ink ? 90 : 170; rgba[p + 2] = ink ? 95 : 190; rgba[p + 3] = 255;
  }
  const gray = contrastGray(rgba), binary = adaptiveInk(gray, w, h);
  assert.equal(gray[10 * w + 16], 0); assert.equal(gray[0], 255);
  assert.equal(binary[10 * w + 16], 0); assert.equal(binary[0], 255);
  assert.ok(adaptiveInk(new Uint8Array(w * h).fill(150), w, h).every(value => value === 255));
});

test('只整理可辨認的魚系用字與空格，不將點猜成0或替未知日期補數字', () => {
  assert.equal(normalizeLabelText('O X T : G a l 4 ; U A S : T e N T - G F P'), 'OXT:Gal4;UAS:TeNT-GFP');
  assert.equal(normalizeLabelText('birth 2?.09.20'), 'birth 2?.09.20');
  assert.equal(extractDate('birth 2?.09.20'), '');
  assert.equal(extractDate('2026/1013'), '2026-10-13');
  assert.equal(extractDate('2026.0115'), '2026-01-15');
  assert.equal(extractDate('2026/115'), '');
});

test('明確選擇排列可補救公母符號漏讀，換行日期不當成子代日期', () => {
  const text = 'OXT:Gal4\n2026/01/15\ndao:Gal4;UAS:TeNT-GFP\n20260904';
  assert.deepEqual(parseLabel(text, 'parents'), {});
  const result = parseLabel(text, 'parents', 'female-first');
  assert.equal(result.femaleSource, 'OXT:Gal4'); assert.equal(result.femaleBirth, '2026-01-15');
  assert.equal(result.maleBirth, '2026-09-04'); assert.equal(result.birthDate, undefined);
  assert.equal(parseLabel(text, 'parents', 'male-first').maleSource, 'OXT:Gal4');
});

test('多次辨識只有一致值可自動帶入，分歧日期須人工確認', () => {
  const ranked = rankReadings([
    { id: 'a', rawText: 'tph2:GFP\nbirth 2026.09.20', confidence: 85 },
    { id: 'b', rawText: 'tph2:GFP\nbirth 2026.09.21', confidence: 80 },
    { id: 'c', rawText: 'tph2:GFP\nbirth 2026.09.20', confidence: 75 },
  ], 'group');
  assert.deepEqual(agreedFields(ranked), { strain: 'tph2:GFP' });
  const consistent = rankReadings([
    { id: 'a', rawText: 'tph2:GFP\nbirth 2026.09.20', confidence: 75 },
    { id: 'b', rawText: 'tph2:GFP\nbirth 2026.09.20', confidence: 70 },
    { id: 'c', rawText: 'water reflections', confidence: 99 },
  ], 'group');
  assert.equal(consistent[0].id, 'a');
  assert.deepEqual(agreedFields(consistent), { strain: 'tph2:GFP', birthDate: '2026-09-20' });
});

test('辨識語言與親魚排列可存入草稿，舊草稿採安全預設', () => {
  const b = { ...newBatch(), ocrLanguage: 'mixed', parentOrder: 'female-first' };
  const restored = readDraft(makeDraft([b], 'cage')).batches[0];
  assert.equal(restored.ocrLanguage, 'mixed'); assert.equal(restored.parentOrder, 'female-first');
  assert.equal(readDraft({ version: 1, batches: [{}] }).batches[0].parentOrder, 'symbols');
});
