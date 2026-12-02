export const STORAGE_KEY = 'fishcard-draft-v1';
export const COUNT_TYPES = { total: '總共', male: '公', female: '母' };
export const TEXT_FIELDS = ['name', 'labelText', 'strain', 'birthDate', 'origin', 'species', 'maleSource', 'maleBirth', 'femaleSource', 'femaleBirth', 'approvalNo', 'cageNo', 'purpose', 'investigator', 'responsible', 'expectedOutDate', 'planNo', 'breeder', 'special', 'moveDate', 'rackDate', 'countType', 'count', 'simulationMode', 'simulationStartMin', 'simulationStartMax', 'ocrLanguage', 'parentOrder'];

export function newBatch(index = 1) {
  return {
    id: crypto.randomUUID(), name: `第${index}缸`, labelText: '', strain: '', birthDate: '',
    origin: '自行繁殖', species: '斑馬魚', maleSource: '', maleBirth: '', femaleSource: '', femaleBirth: '',
    approvalNo: '', cageNo: '', purpose: '', investigator: '', responsible: '', expectedOutDate: '',
    planNo: '', breeder: '', special: '', moveDate: '', rackDate: '', countType: 'total', count: '',
    autoMove: true, autoRack: true, labelMode: 'parents', deaths: Array(30).fill(''), demo: false,
    simulationMode: 'perDay', simulationStartMin: '7', simulationStartMax: '9', deathSimulation: null,
    ocrLanguage: 'eng', parentOrder: 'symbols',
  };
}

export function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 1900 || y > 2199) return false;
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return parsed.getUTCFullYear() === y && parsed.getUTCMonth() === m - 1 && parsed.getUTCDate() === d;
}

export function dayDate(birthDate, day) {
  if (!validDate(birthDate) || !Number.isInteger(day) || day < 1) return '';
  const value = new Date(`${birthDate}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + day - 1);
  return value.toISOString().slice(0, 10);
}

export const displayDate = value => validDate(value) ? value.replaceAll('-', '/') : '';
export const moveDate = batch => batch.autoMove ? dayDate(batch.birthDate, 30) : (batch.moveDate || '');
export const rackDate = batch => batch.autoRack ? dayDate(batch.birthDate, 30) : (batch.rackDate || '');

export function countText(batch) {
  const count = String(batch.count ?? '');
  return /^\d{1,5}$/.test(count) ? `${COUNT_TYPES[batch.countType] || COUNT_TYPES.total} ${count}隻` : '';
}

export function foodForDay(day) {
  if (!Number.isInteger(day) || day < 1) throw new Error('天數必須從第1天開始');
  if (day <= 7) return '無';
  if (day <= 14) return '草履蟲';
  if (day <= 21) return '草履蟲＋豐年蝦';
  return '豐年蝦';
}

export function recordsFor(batch) {
  if (!validDate(batch.birthDate)) return [];
  return Array.from({ length: 30 }, (_, i) => ({
    day: i + 1, date: dayDate(batch.birthDate, i + 1), food: foodForDay(i + 1),
    death: batch.deaths?.[i] ?? '', rackDate: i === 29 ? rackDate(batch) : '',
  }));
}

export function deathSummary(deaths = []) {
  const entries = Array.from({ length: 30 }, (_, i) => deaths[i]);
  const filled = entries.filter(value => value !== '' && value != null && /^\d{1,4}$/.test(String(value))).map(Number);
  return {
    filledDays: filled.length,
    zeroDays: filled.filter(value => value === 0).length,
    nonzeroDays: filled.filter(value => value > 0).length,
    totalDeaths: filled.reduce((sum, value) => sum + value, 0),
    firstDeathDay: entries.findIndex(value => value !== '' && Number(value) > 0) + 1,
  };
}

export function simulateDeaths({ mode = 'perDay', startMin = 7, startMax = 9 } = {}, random = Math.random) {
  const first = Number(startMin), last = Number(startMax);
  if (!['perDay', 'total'].includes(mode)) throw new Error('請選擇5～10隻的計算方式。');
  if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || last > 22 || first > last) {
    throw new Error('起始日請填第1～22天的整數，最早日不能晚於最晚日。');
  }
  const integer = (min, max) => min + Math.floor(random() * (max - min + 1));
  const startDay = integer(first, last);
  const eligibleCount = 31 - startDay;
  // 18–21 zero days in the whole 30-day form means 9–12 nonzero days.
  // With at most 10 deaths in total, only 9 or 10 nonzero days are feasible.
  const choices = [18, 19, 20, 21].filter(zeros => 30 - zeros <= eligibleCount && (mode !== 'total' || 30 - zeros <= 10));
  const zeroDays = choices[integer(0, choices.length - 1)];
  const nonzeroDays = 30 - zeroDays;
  const candidates = Array.from({ length: 30 - startDay }, (_, i) => startDay + i + 1);
  for (let i = candidates.length - 1; i > 0; i -= 1) {
    const j = integer(0, i); [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  // The sampled starting day is the actual first nonzero day, not just a lower bound.
  const days = [startDay, ...candidates.slice(0, nonzeroDays - 1)];
  const deaths = Array(30).fill('0');
  if (mode === 'perDay') {
    for (const day of days) deaths[day - 1] = String(integer(5, 10));
  } else {
    const total = integer(Math.max(5, nonzeroDays), 10);
    for (const day of days) deaths[day - 1] = '1';
    for (let n = nonzeroDays; n < total; n += 1) {
      const day = days[integer(0, days.length - 1)]; deaths[day - 1] = String(Number(deaths[day - 1]) + 1);
    }
  }
  return {
    deaths,
    deathSimulation: { simulated: true, mode, startDay, ...deathSummary(deaths), manuallyEdited: false },
  };
}

export function validateBatches(batches, output) {
  if (!batches.length) throw new Error('請先新增一缸資料。');
  for (const b of batches) {
    if (output !== 'cage' && !validDate(b.birthDate)) throw new Error(`${b.name || '此缸'}：請填寫本批魚出生日期，才能產生30天繁殖紀錄表。`);
    for (const key of ['birthDate', 'maleBirth', 'femaleBirth', 'expectedOutDate', 'moveDate', 'rackDate']) {
      if (b[key] && !validDate(b[key])) throw new Error(`${b.name}：有日期格式不正確，請重新選擇日期。`);
    }
    if (!Object.hasOwn(COUNT_TYPES, b.countType || 'total')) throw new Error(`${b.name}：隻數類型請選總共、公或母。`);
    if (b.count !== '' && b.count != null && !/^\d{1,5}$/.test(String(b.count))) throw new Error(`${b.name}：隻數請填0至99999的整數，或留白。`);
    for (const n of b.deaths || []) {
      if (n !== '' && n != null && !/^\d{1,4}$/.test(String(n))) throw new Error(`${b.name}：隻數請填0至9999的整數，或留白。`);
    }
  }
}

export function extractDate(text) {
  const full = String(text).match(/\b((?:19|20|21)\d{2})\s*[./年-]\s*(\d{1,2})\s*[./月-]\s*(\d{1,2})(?:日)?\b/)
    || String(text).match(/\b((?:19|20|21)\d{2})\s*[./-]\s*(\d{2})(\d{2})\b/)
    || String(text).match(/\b((?:19|20|21)\d{2})(\d{2})(\d{2})\b/);
  if (!full) return '';
  const value = `${full[1]}-${full[2].padStart(2, '0')}-${full[3].padStart(2, '0')}`;
  return validDate(value) ? value : '';
}

export function extractStrain(text) {
  const cleaned = String(text).replace(/\s*([:;：；])\s*/g, '$1').replaceAll('：', ':').replaceAll('；', ';');
  const match = cleaned.match(/[A-Za-z][A-Za-z0-9_+-]*:[A-Za-z0-9_:+;×()\[\]./-]+/);
  if (match) return match[0].replace(/[.;]+$/, '');
  const wt = cleaned.match(/\bWT\s*[x×]\s*WT\b/i);
  return wt ? 'WT×WT' : '';
}

export function parseLabel(text, mode = 'parents', parentOrder = 'symbols') {
  const result = {};
  const lines = [];
  for (const line of String(text).split(/[\r\n]+/).map(value => value.trim()).filter(Boolean)) {
    if (lines.length && !extractStrain(line) && extractDate(line) && !/[♀♂母公]|\b(?:female|male)\b/i.test(line)) lines[lines.length - 1] += ` ${line}`;
    else if (lines.length && /^(?:♀|♂|母|公|female|male)\s*[:：]?\s*$/i.test(lines[lines.length - 1])) lines[lines.length - 1] += ` ${line}`;
    else lines.push(line);
  }
  if (mode === 'parents') {
    if (['female-first', 'male-first'].includes(parentOrder)) {
      const parents = lines.filter(line => extractStrain(line)).slice(0, 2);
      parents.forEach((line, index) => {
        const prefix = (index === 0) === (parentOrder === 'female-first') ? 'female' : 'male';
        const strain = extractStrain(line), born = extractDate(line);
        if (strain) result[`${prefix}Source`] = strain;
        if (born) result[`${prefix}Birth`] = born;
      });
      return result;
    }
    for (const line of lines) {
      const female = /♀|母|\bfemale\b/i.test(line);
      const male = !female && /♂|公|\bmale\b/i.test(line);
      if (!female && !male) continue;
      const prefix = female ? 'female' : 'male';
      const strain = extractStrain(line), born = extractDate(line);
      if (strain) result[`${prefix}Source`] = strain;
      if (born) result[`${prefix}Birth`] = born;
    }
    // Parent dates must never be inferred as offspring birth dates.
  } else {
    const strain = extractStrain(text);
    if (strain) result.strain = strain;
    const birthLine = lines.find(line => /birth|出生|孵化/i.test(line));
    const born = extractDate(birthLine || (lines.length <= 2 ? text : ''));
    if (born) result.birthDate = born;
  }
  return result;
}

export function makeDraft(batches, output) {
  return { version: 1, output, batches: batches.map(b => {
    const saved = { ...b }; delete saved.photoUrl; delete saved.photoFile; return saved;
  }) };
}

export function readDraft(raw) {
  if (!raw || raw.version !== 1 || !Array.isArray(raw.batches) || raw.batches.length < 1 || raw.batches.length > 50) throw new Error('草稿格式不正確，請選擇本網站匯出的JSON草稿。');
  const output = ['cage', 'breeding', 'both'].includes(raw.output) ? raw.output : 'cage';
  const batches = raw.batches.map((item, i) => {
    if (!item || typeof item !== 'object') throw new Error('草稿內的魚缸資料不正確。');
    const b = newBatch(i + 1);
    for (const key of TEXT_FIELDS) if (typeof item[key] === 'string') b[key] = item[key].slice(0, key === 'labelText' ? 10000 : key === 'special' ? 1500 : 300);
    b.countType = Object.hasOwn(COUNT_TYPES, item.countType) ? item.countType : 'total';
    b.count = /^\d{1,5}$/.test(String(item.count ?? '')) ? String(item.count) : '';
    if (!Object.hasOwn(item, 'count') && !Object.hasOwn(item, 'countType')) {
      // Preserve older drafts: one sex retains its label; two supplied counts become a total.
      const male = /^\d{1,4}$/.test(String(item.maleCount ?? '')) ? Number(item.maleCount) : null;
      const female = /^\d{1,4}$/.test(String(item.femaleCount ?? '')) ? Number(item.femaleCount) : null;
      if (male !== null && female !== null) b.count = String(male + female);
      else if (male !== null) { b.countType = 'male'; b.count = String(male); }
      else if (female !== null) { b.countType = 'female'; b.count = String(female); }
    }
    b.autoMove = item.autoMove !== false; b.autoRack = item.autoRack !== false;
    b.labelMode = item.labelMode === 'group' ? 'group' : 'parents'; b.demo = item.demo === true;
    b.ocrLanguage = item.ocrLanguage === 'mixed' ? 'mixed' : 'eng';
    b.parentOrder = ['female-first', 'male-first'].includes(item.parentOrder) ? item.parentOrder : 'symbols';
    b.deaths = Array.from({ length: 30 }, (_, n) => /^\d{1,4}$/.test(String(item.deaths?.[n] ?? '')) ? String(item.deaths[n]) : '');
    b.simulationMode = item.simulationMode === 'total' ? 'total' : 'perDay';
    for (const key of ['simulationStartMin', 'simulationStartMax']) {
      if (!/^\d{1,2}$/.test(b[key]) || Number(b[key]) < 1 || Number(b[key]) > 22) b[key] = key === 'simulationStartMin' ? '7' : '9';
    }
    if (item.deathSimulation?.simulated === true) {
      b.deathSimulation = {
        simulated: true, mode: item.deathSimulation.mode === 'total' ? 'total' : 'perDay',
        startDay: deathSummary(b.deaths).firstDeathDay,
        ...deathSummary(b.deaths), manuallyEdited: item.deathSimulation.manuallyEdited === true,
      };
    }
    return b;
  });
  return { batches, output };
}
