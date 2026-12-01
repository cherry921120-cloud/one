import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateDeaths, deathSummary, newBatch, readDraft, makeDraft } from '../src/model.js';

function generator(seed) {
  let state = seed >>> 0;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
}

test('每日模式：首個死亡日為第7–9天，整份30天中18–21天為0，其餘各5–10隻', () => {
  const starts = new Set(), zeroCounts = new Set();
  const random = generator(12345);
  for (let i = 0; i < 120; i += 1) {
    const { deaths, deathSimulation: meta } = simulateDeaths({}, random);
    assert.equal(deaths.length, 30);
    assert.ok(deaths.every(value => /^\d+$/.test(value)));
    const values = deaths.map(Number);
    const first = values.findIndex(value => value > 0) + 1;
    assert.ok(first >= 7 && first <= 9);
    assert.equal(first, meta.startDay);
    assert.ok(values.slice(0, first - 1).every(value => value === 0));
    assert.ok(values.filter(value => value > 0).every(value => value >= 5 && value <= 10));
    const zeroDays = values.filter(value => value === 0).length;
    assert.ok(zeroDays >= 18 && zeroDays <= 21);
    assert.equal(meta.zeroDays, zeroDays);
    assert.equal(meta.totalDeaths, values.reduce((sum, value) => sum + value, 0));
    assert.equal(meta.simulated, true);
    starts.add(first); zeroCounts.add(zeroDays);
  }
  assert.deepEqual([...starts].sort(), [7, 8, 9]);
  assert.deepEqual([...zeroCounts].sort(), [18, 19, 20, 21]);
});

test('合計模式同時符合死亡總數與零死亡日比例，而不生成不可能的5–8隻合計', () => {
  const random = generator(42);
  for (let i = 0; i < 80; i += 1) {
    const { deaths, deathSimulation: meta } = simulateDeaths({ mode: 'total' }, random);
    const total = deaths.reduce((sum, value) => sum + Number(value), 0);
    assert.ok(total >= 5 && total <= 10);
    assert.ok(total >= 9);
    assert.ok(meta.zeroDays >= 18 && meta.zeroDays <= 21);
    assert.ok(meta.zeroDays >= 20);
    assert.ok(meta.nonzeroDays >= 9 && meta.nonzeroDays <= 10);
    assert.equal(meta.mode, 'total');
    assert.equal(meta.totalDeaths, total);
    assert.equal(Number(deaths[meta.startDay - 1]) > 0, true);
  }
});

test('自訂固定起始日與最晚可行起始日仍符合比例；不接受不可能或倒置的範圍', () => {
  for (const mode of ['perDay', 'total']) {
    const result = simulateDeaths({ mode, startMin: '22', startMax: '22' }, generator(8));
    assert.equal(result.deathSimulation.startDay, 22);
    assert.equal(result.deathSimulation.zeroDays, 21);
  }
  for (const [startMin, startMax] of [[0, 9], [7, 31], [9, 7], [7.5, 9], ['', 9], [23, 23]]) {
    assert.throws(() => simulateDeaths({ startMin, startMax }), /起始日/);
  }
  assert.throws(() => simulateDeaths({ mode: 'unknown' }), /計算方式/);
});

test('草稿保留模擬標示及逐日數字；手動修改後標示仍存在，舊草稿可正常讀取', () => {
  const generated = simulateDeaths({ mode: 'total' }, generator(17));
  const batch = { ...newBatch(), ...generated, simulationMode: 'total', simulationStartMin: '7', simulationStartMax: '9' };
  const saved = makeDraft([batch], 'both');
  const restored = readDraft(saved).batches[0];
  assert.deepEqual(restored.deaths, batch.deaths);
  assert.equal(restored.deathSimulation.simulated, true);
  assert.equal(restored.simulationMode, 'total');
  saved.batches[0].deaths[0] = '2';
  saved.batches[0].deathSimulation.manuallyEdited = true;
  const edited = readDraft(saved).batches[0];
  assert.equal(edited.deathSimulation.simulated, true);
  assert.equal(edited.deathSimulation.manuallyEdited, true);
  assert.equal(edited.deathSimulation.totalDeaths, deathSummary(edited.deaths).totalDeaths);
  delete saved.batches[0].deathSimulation;
  const legacy = readDraft(saved).batches[0];
  assert.equal(legacy.deathSimulation, null);
});
