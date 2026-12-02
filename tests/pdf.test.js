import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import { newBatch, simulateDeaths } from '../src/model.js';
import { generatePdf } from '../src/pdf.js';

const loader = path => readFile(new URL(`../public/${path}`, import.meta.url));

test('以真實原範本匯出完整中文PDF，兩種表格合併三頁', async () => {
  const b = { ...newBatch(), name: '整合測試', strain: 'testDriver:Gal4;UAS:test-GFP', birthDate: '2026-01-01',
    approvalNo: '測試字第123號', cageNo: '測試001', origin: '自行繁殖', purpose: '測試用途',
    investigator: '測試主持人', responsible: '測試負責人', expectedOutDate: '2026-12-31', planNo: 'TEST-01', countType: 'total', count: '7',
    femaleSource: 'testDriver:Gal4', femaleBirth: '2025-01-01', maleSource: 'WT×WT', maleBirth: '2025-02-01' };
  b.deaths[0] = '0'; b.deaths[10] = '1';
  const bytes = await generatePdf([b], 'both', loader);
  const pdf = await PDFDocument.load(bytes);
  assert.equal(pdf.getPageCount(), 3);
  assert.equal(pdf.getPage(0).getWidth(), 842);
  assert.equal(pdf.getPage(0).getHeight(), 595);
  assert.ok(pdf.getPages().slice(1).every(page => Math.abs(page.getWidth() - 595.3) < 1 && Math.abs(page.getHeight() - 841.9) < 1));
  assert.ok(bytes.byteLength > 10000);
  await mkdir(new URL('../test-output/', import.meta.url), { recursive: true });
  await writeFile(new URL('../test-output/complete.pdf', import.meta.url), bytes);
});

test('含模擬死亡數的繁殖PDF保留來源中繼資料，籠卡單獨匯出不受影響', async () => {
  const b = { ...newBatch(), birthDate: '2026-01-01', ...simulateDeaths() };
  const bytes = await generatePdf([b], 'both', loader);
  const pdf = await PDFDocument.load(bytes);
  assert.equal(pdf.getPageCount(), 3);
  assert.match(pdf.getSubject(), /模擬死亡資料/);
  await mkdir(new URL('../test-output/', import.meta.url), { recursive: true });
  await writeFile(new URL('../test-output/simulation.pdf', import.meta.url), bytes);
  const cage = await PDFDocument.load(await generatePdf([b], 'cage', loader));
  assert.equal(cage.getSubject(), undefined);
});

test('籠卡A4橫向四缸一頁，第五缸換頁；合併輸出保留繁殖表直向', async () => {
  await mkdir(new URL('../test-output/', import.meta.url), { recursive: true });
  for (const count of [1, 2, 3, 4, 5]) {
    const batches = Array.from({ length: count }, (_, i) => ({ ...newBatch(i + 1), cageNo: `TEST-CAGE-${i + 1}`, strain: `test${i + 1}:GFP`, origin: `測試來源${i + 1}`, birthDate: '2026-01-01' }));
    const bytes = await generatePdf(batches, 'cage', loader), pdf = await PDFDocument.load(bytes);
    assert.equal(pdf.getPageCount(), Math.ceil(count / 4));
    assert.ok(pdf.getPages().every(page => page.getWidth() === 842 && page.getHeight() === 595));
    await writeFile(new URL(`../test-output/packed-cages-${count}.pdf`, import.meta.url), bytes);
    if (count === 2) assert.equal((await PDFDocument.load(await generatePdf(batches, 'both', loader))).getPageCount(), 5);
    if (count === 5) {
      const combined = await PDFDocument.load(await generatePdf(batches, 'both', loader));
      assert.equal(combined.getPageCount(), 12);
      assert.ok(combined.getPages().slice(0, 2).every(page => page.getWidth() > page.getHeight()));
      assert.ok(combined.getPages().slice(2).every(page => page.getWidth() < page.getHeight()));
    }
  }
});
