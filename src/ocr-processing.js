import { parseLabel } from './model.js';

export function normalizeLabelText(value) {
  return String(value || '').replaceAll('：', ':').replaceAll('；', ';')
    .replace(/\bO\s*X\s*T(?=\s*:)/gi, 'OXT')
    .replace(/\bU\s*A\s*S(?=\s*:)/gi, 'UAS')
    .replace(/\bG\s*a\s*l\s*4\b/gi, 'Gal4')
    .replace(/\bT\s*e\s*N\s*T\b/gi, 'TeNT')
    .replace(/\bG\s*F\s*P\b/gi, 'GFP')
    .replace(/\s*([:;/-])\s*/g, '$1')
    .split('\n').map(line => line.trim()).join('\n').trim().slice(0, 10000);
}

export function contrastGray(pixels) {
  const values = new Uint8Array(pixels.length / 4);
  const histogram = new Uint32Array(256);
  for (let i = 0; i < values.length; i += 1) {
    const p = i * 4;
    const value = Math.round(.299 * pixels[p] + .587 * pixels[p + 1] + .114 * pixels[p + 2]);
    values[i] = value; histogram[value] += 1;
  }
  const quantile = fraction => {
    let count = 0;
    for (let i = 0; i < 256; i += 1) { count += histogram[i]; if (count >= values.length * fraction) return i; }
    return 255;
  };
  const low = quantile(.015), high = Math.max(low + 20, quantile(.985));
  for (let i = 0; i < values.length; i += 1) values[i] = Math.max(0, Math.min(255, Math.round((values[i] - low) * 255 / (high - low))));
  return values;
}

export function adaptiveInk(gray, width, height, radius = 15) {
  const stride = width + 1;
  const sums = new Uint32Array(stride * (height + 1));
  for (let y = 0; y < height; y += 1) {
    let row = 0;
    for (let x = 0; x < width; x += 1) { row += gray[y * width + x]; sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1] + row; }
  }
  const result = new Uint8Array(gray.length);
  for (let y = 0; y < height; y += 1) {
    const top = Math.max(0, y - radius), bottom = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x += 1) {
      const left = Math.max(0, x - radius), right = Math.min(width, x + radius + 1);
      const sum = sums[bottom * stride + right] - sums[top * stride + right] - sums[bottom * stride + left] + sums[top * stride + left];
      const mean = sum / ((bottom - top) * (right - left));
      result[y * width + x] = gray[y * width + x] < mean - 10 ? 0 : 255;
    }
  }
  return result;
}

export function rankReadings(readings, mode, parentOrder = 'symbols') {
  return readings.map(reading => {
    const text = normalizeLabelText(reading.rawText);
    const fields = parseLabel(text, mode, parentOrder);
    const fieldCount = Object.keys(fields).length;
    const score = Number(reading.confidence || 0) + fieldCount * 18;
    return { ...reading, text, fields, fieldCount, score };
  }).sort((a, b) => b.score - a.score);
}

export function agreedFields(readings) {
  const results = {};
  const keys = new Set(readings.flatMap(reading => Object.keys(reading.fields)));
  for (const key of keys) {
    const values = readings.map(reading => reading.fields[key]).filter(Boolean);
    if (values.length >= 2 && new Set(values).size === 1) results[key] = values[0];
  }
  return results;
}
