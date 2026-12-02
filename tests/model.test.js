import test from 'node:test';
import assert from 'node:assert/strict';
import { dayDate, foodForDay, recordsFor, newBatch, parseLabel, extractDate, validDate, moveDate, rackDate, validateBatches, readDraft, makeDraft, countText } from '../src/model.js';

test('30天以出生當天為第1天，跨月、跨年、閏年使用UTC日期', () => {
  assert.equal(dayDate('2026-10-13', 30), '2026-11-11');
  assert.equal(dayDate('2026-09-20', 30), '2026-10-19');
  assert.equal(dayDate('2026-12-20', 30), '2027-01-18');
  assert.equal(dayDate('2028-02-01', 30), '2028-03-01');
  assert.equal(dayDate('2026-02-30', 30), '');
  assert.equal(validDate('2026-02-29'), false);
});

test('三階段食物與前7天無餵食，邊界沒有重複或缺日', () => {
  assert.equal(foodForDay(1), '無'); assert.equal(foodForDay(7), '無');
  assert.equal(foodForDay(8), '草履蟲'); assert.equal(foodForDay(14), '草履蟲');
  assert.equal(foodForDay(15), '草履蟲＋豐年蝦'); assert.equal(foodForDay(21), '草履蟲＋豐年蝦');
  assert.equal(foodForDay(22), '豐年蝦');
  const batch = { ...newBatch(), birthDate: '2026-10-13' };
  const records = recordsFor(batch);
  assert.equal(records.length, 30);
  assert.equal(new Set(records.map(r => r.date)).size, 30);
  assert.equal(records.filter(r => r.food === '無').length, 7);
  assert.equal(records.filter(r => r.food === '豐年蝦').length, 9);
  assert.equal(records[29].rackDate, '2026-11-11');
  assert.ok(records.slice(0, 29).every(r => r.rackDate === ''));
  assert.ok(records.every(r => r.death === ''));
});

test('移入、上架日期可依使用者選擇手動修正或保持空白', () => {
  const batch = { ...newBatch(), birthDate: '2026-09-20' };
  assert.equal(moveDate(batch), '2026-10-19'); assert.equal(rackDate(batch), '2026-10-19');
  batch.autoMove = false; batch.moveDate = '2026-10-21';
  batch.autoRack = false; batch.rackDate = '';
  assert.equal(moveDate(batch), '2026-10-21'); assert.equal(rackDate(batch), '');
});

test('親魚標籤日期不推定為子代出生日期或子代品系', () => {
  const result = parseLabel('♀ OXT:Gal4 2026/01/15\n♂ dao:Gal4;UAS:TeNT-GFP 20260904');
  assert.equal(result.femaleSource, 'OXT:Gal4');
  assert.equal(result.femaleBirth, '2026-01-15');
  assert.equal(result.maleBirth, '2026-09-04');
  assert.equal(result.maleSource, 'dao:Gal4;UAS:TeNT-GFP');
  assert.equal(result.birthDate, undefined); assert.equal(result.strain, undefined);
});

test('單一魚系模式可讀出生日期；曖昧或不存在的日期不猜測', () => {
  assert.deepEqual(parseLabel('tph2:GFP\nbirth 2026.09.20', 'group'), { strain: 'tph2:GFP', birthDate: '2026-09-20' });
  assert.equal(extractDate('birth 2?.09.20'), '');
  assert.equal(extractDate('2026.11.31'), '');
  assert.equal(extractDate('20250521'), '2025-05-21');
  assert.equal(extractDate('2026.1.15'), '2026-01-15');
});

test('所有籠卡補充欄位可留白；繁殖表需有本批出生日期', () => {
  const b = newBatch();
  assert.doesNotThrow(() => validateBatches([b], 'cage'));
  assert.throws(() => validateBatches([b], 'breeding'), /出生日期/);
  b.birthDate = '2026-10-13';
  assert.doesNotThrow(() => validateBatches([b], 'both'));
  b.deaths[0] = '-1'; assert.throws(() => validateBatches([b], 'breeding'), /整數/);
  b.deaths[0] = '0'; assert.doesNotThrow(() => validateBatches([b], 'breeding'));
});

test('JSON草稿保留明確的0，排除照片、非法欄位與網頁內容', () => {
  const batch = { ...newBatch(), photoUrl: 'blob:test', photoFile: { private: true } };
  batch.deaths[0] = '0'; batch.deaths[1] = '2';
  const saved = makeDraft([batch], 'both');
  assert.equal(saved.batches[0].photoUrl, undefined); assert.equal(saved.batches[0].photoFile, undefined);
  saved.batches[0].deaths[2] = '-3'; saved.batches[0].html = '<script>test</script>';
  const result = readDraft(saved);
  assert.deepEqual(result.batches[0].deaths.slice(0, 3), ['0', '2', '']);
  assert.equal(result.batches[0].html, undefined);
  assert.equal(result.output, 'both');
  assert.throws(() => readDraft({ version: 5, batches: [] }), /格式/);
});

test('單格隻數保留三種類型與0，舊公母草稿轉換時保留數量', () => {
  assert.equal(countText(newBatch()), '');
  for (const [countType, label] of Object.entries({ total: '總共', male: '公', female: '母' })) {
    const batch = { ...newBatch(), countType, count: '0' };
    const restored = readDraft(makeDraft([batch], 'cage')).batches[0];
    assert.equal(restored.countType, countType);
    assert.equal(countText(restored), `${label} 0隻`);
    assert.doesNotThrow(() => validateBatches([restored], 'cage'));
    assert.throws(() => validateBatches([{ ...batch, count: '-1' }], 'cage'), /整數/);
  }
  const legacy = item => readDraft({ version: 1, output: 'cage', batches: [item] }).batches[0];
  assert.equal(countText(legacy({ maleCount: '7' })), '公 7隻');
  assert.equal(countText(legacy({ femaleCount: '0' })), '母 0隻');
  assert.equal(countText(legacy({ maleCount: '7', femaleCount: '12' })), '總共 19隻');
  assert.equal(countText(legacy({ maleCount: '', femaleCount: '' })), '');
  assert.equal(countText(legacy({ countType: 'female', count: '', maleCount: '7' })), '');
  assert.equal(countText(legacy({ countType: 'unknown', count: '8' })), '總共 8隻');
});
