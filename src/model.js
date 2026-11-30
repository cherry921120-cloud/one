export const STORAGE_KEY = 'fishcard-draft-v1';
export const TEXT_FIELDS = ['name', 'labelText', 'strain', 'birthDate', 'origin', 'species', 'maleSource', 'maleBirth', 'femaleSource', 'femaleBirth', 'approvalNo', 'cageNo', 'purpose', 'investigator', 'responsible', 'expectedOutDate', 'planNo', 'breeder', 'special', 'moveDate', 'rackDate', 'maleCount', 'femaleCount'];

export function newBatch(index = 1) {
  return {
    id: crypto.randomUUID(), name: `第${index}缸`, labelText: '', strain: '', birthDate: '',
    origin: '自行繁殖', species: '斑馬魚', maleSource: '', maleBirth: '', femaleSource: '', femaleBirth: '',
    approvalNo: '', cageNo: '', purpose: '', investigator: '', responsible: '', expectedOutDate: '',
    planNo: '', breeder: '', special: '', moveDate: '', rackDate: '', maleCount: '', femaleCount: '',
    autoMove: true, autoRack: true, labelMode: 'parents', deaths: Array(30).fill(''), demo: false,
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

export function validateBatches(batches, output) {
  if (!batches.length) throw new Error('請先新增一缸資料。');
  for (const b of batches) {
    if (output !== 'cage' && !validDate(b.birthDate)) throw new Error(`${b.name || '此缸'}：請填寫本批魚出生日期，才能產生30天繁殖紀錄表。`);
    for (const key of ['birthDate', 'maleBirth', 'femaleBirth', 'expectedOutDate', 'moveDate', 'rackDate']) {
      if (b[key] && !validDate(b[key])) throw new Error(`${b.name}：有日期格式不正確，請重新選擇日期。`);
    }
    for (const n of [...(b.deaths || []), b.maleCount, b.femaleCount]) {
      if (n !== '' && n != null && !/^\d{1,4}$/.test(String(n))) throw new Error(`${b.name}：隻數請填0至9999的整數，或留白。`);
    }
  }
}

export function extractDate(text) {
  const full = String(text).match(/\b((?:19|20|21)\d{2})\s*[./年-]\s*(\d{1,2})\s*[./月-]\s*(\d{1,2})(?:日)?\b/)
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

export function parseLabel(text, mode = 'parents') {
  const result = {};
  const lines = String(text).split(/[\r\n]+/).filter(Boolean);
  if (mode === 'parents') {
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
    b.autoMove = item.autoMove !== false; b.autoRack = item.autoRack !== false;
    b.labelMode = item.labelMode === 'group' ? 'group' : 'parents'; b.demo = item.demo === true;
    b.deaths = Array.from({ length: 30 }, (_, n) => /^\d{1,4}$/.test(String(item.deaths?.[n] ?? '')) ? String(item.deaths[n]) : '');
    return b;
  });
  return { batches, output };
}
