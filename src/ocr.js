import { contrastGray, adaptiveInk, rankReadings, agreedFields } from './ocr-processing.js';

let workerPromise;
let workerLanguage;
let logHandler = () => {};
let activePass = -1;
let activeMethod = '';

export async function readPhoto(file, crop, onProgress, { language = 'eng', labelMode = 'parents', parentOrder = 'symbols' } = {}) {
  logHandler = onProgress;
  activePass = -1;
  logHandler({ progress: .01, status: '準備標籤影像' });
  const bitmap = await createImageBitmap(file);
  const rect = crop && crop.w > .015 && crop.h > .015 ? crop : { x: 0, y: 0, w: 1, h: 1 };
  const width = Math.max(1, Math.round(bitmap.width * rect.w));
  const height = Math.max(1, Math.round(bitmap.height * rect.h));
  const scale = Math.min(2.5, Math.max(1, 1600 / width), 2700 / Math.max(width, height), Math.sqrt(1800000 / (width * height)));
  const padding = 24;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale)) + padding * 2; canvas.height = Math.max(1, Math.round(height * scale)) + padding * 2;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingEnabled = true; context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, bitmap.width * rect.x, bitmap.height * rect.y, width, height, padding, padding, canvas.width - padding * 2, canvas.height - padding * 2);
  bitmap.close();
  const gray = contrastGray(context.getImageData(0, 0, canvas.width, canvas.height).data);
  const ink = adaptiveInk(gray, canvas.width, canvas.height);
  const converted = values => {
    const result = document.createElement('canvas'); result.width = canvas.width; result.height = canvas.height;
    const ctx = result.getContext('2d'); const pixels = ctx.createImageData(result.width, result.height);
    for (let i = 0; i < values.length; i += 1) { const p = i * 4; pixels.data[p] = pixels.data[p + 1] = pixels.data[p + 2] = values[i]; pixels.data[p + 3] = 255; }
    ctx.putImageData(pixels, 0, 0); return result;
  };
  const languageKey = language === 'mixed' ? 'eng+chi_tra' : 'eng';
  if (workerPromise && workerLanguage !== languageKey) { await (await workerPromise).terminate(); workerPromise = null; }
  if (!workerPromise) {
    workerLanguage = languageKey;
    workerPromise = import('tesseract.js').then(({ createWorker }) => createWorker(languageKey.split('+'), 1, {
      workerPath: new URL('ocr/worker.min.js', document.baseURI).href,
      corePath: new URL('ocr/core/', document.baseURI).href,
      langPath: new URL('ocr/lang/', document.baseURI).href,
      workerBlobURL: false,
      logger: message => logHandler({ ...message, progress: activePass < 0 ? (message.progress || 0) * .2 : .2 + (activePass + (message.progress || 0)) * .8 / 3, status: activePass < 0 ? '載入本機辨識資料' : `第${activePass + 1}/3次辨識：${activeMethod}` }),
    }, { load_system_dawg: '0', load_freq_dawg: '0' })).catch(error => { workerPromise = null; throw error; });
  }
  const worker = await workerPromise;
  const passes = [
    { id: 'original', method: '原圖', image: canvas, psm: '6' },
    { id: 'contrast', method: '增強對比', image: converted(gray), psm: '6' },
    { id: 'ink', method: '去除背景', image: converted(ink), psm: '11' },
  ];
  const readings = [];
  for (const [index, pass] of passes.entries()) {
    activePass = index; activeMethod = pass.method;
    logHandler({ progress: .2 + index * .8 / 3, status: `第${index + 1}/3次辨識：${pass.method}` });
    await worker.setParameters({ tessedit_pageseg_mode: pass.psm, user_defined_dpi: '300', preserve_interword_spaces: '1' });
    const { data } = await worker.recognize(pass.image);
    readings.push({ id: pass.id, method: pass.method, rawText: data.text.trim(), confidence: data.confidence });
    pass.image.width = 1; pass.image.height = 1;
  }
  const candidates = rankReadings(readings, labelMode, parentOrder);
  logHandler({ progress: 1, status: '多次辨識已完成，請核對候選結果' });
  return { text: candidates[0]?.text || '', candidates, agreed: agreedFields(candidates) };
}

export async function rotatePhoto(file) {
  const image = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = image.height; canvas.height = image.width;
  const ctx = canvas.getContext('2d');
  ctx.translate(canvas.width, 0); ctx.rotate(Math.PI / 2); ctx.drawImage(image, 0, 0); image.close();
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('照片旋轉失敗，請換一張圖片。');
  return new File([blob], file.name, { type: 'image/png' });
}
