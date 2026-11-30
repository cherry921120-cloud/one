let workerPromise;
let logHandler = () => {};

export async function readPhoto(file, crop, onProgress) {
  logHandler = onProgress;
  const bitmap = await createImageBitmap(file);
  const rect = crop && crop.w > .015 && crop.h > .015 ? crop : { x: 0, y: 0, w: 1, h: 1 };
  const width = Math.max(1, Math.round(bitmap.width * rect.w));
  const height = Math.max(1, Math.round(bitmap.height * rect.h));
  const scale = Math.min(1, 2600 / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext('2d').drawImage(bitmap, bitmap.width * rect.x, bitmap.height * rect.y, width, height, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  if (!workerPromise) {
    workerPromise = import('tesseract.js').then(({ createWorker }) => createWorker(['eng', 'chi_tra'], 1, {
      workerPath: new URL('ocr/worker.min.js', document.baseURI).href,
      corePath: new URL('ocr/core/', document.baseURI).href,
      langPath: new URL('ocr/lang/', document.baseURI).href,
      workerBlobURL: false,
      logger: message => logHandler(message),
    })).catch(error => { workerPromise = null; throw error; });
  }
  const worker = await workerPromise;
  await worker.setParameters({ tessedit_pageseg_mode: '6' });
  const result = await worker.recognize(canvas);
  return result.data.text.trim();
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
