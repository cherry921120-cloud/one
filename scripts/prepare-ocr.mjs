import { mkdir, copyFile, readdir, access, rm, readFile, writeFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';

const root = resolve(import.meta.dirname, '..');
const target = resolve(root, 'public/ocr');
await rm(resolve(target, 'core'), { recursive: true, force: true });
await mkdir(resolve(target, 'core'), { recursive: true });
await mkdir(resolve(target, 'lang'), { recursive: true });
await copyFile(resolve(root, 'node_modules/tesseract.js/dist/worker.min.js'), resolve(target, 'worker.min.js'));
for (const name of await readdir(resolve(root, 'node_modules/tesseract.js-core'))) {
  if (/^tesseract-core-(simd-)?lstm\.wasm(?:\.js)?$/.test(name)) await copyFile(resolve(root, 'node_modules/tesseract.js-core', name), resolve(target, 'core', name));
}
for (const lang of ['eng', 'chi_tra']) {
  const destination = resolve(target, 'lang', `${lang}.traineddata.gz`);
  try { if ((await stat(destination)).size < 4 * 1024 * 1024) continue; } catch {}
  const temporary = `${destination}.tmp`;
  try {
    execFileSync('curl', ['--fail', '--location', '--silent', '--show-error', '--retry', '2', '--output', temporary, `https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/${lang}.traineddata`], { stdio: 'inherit' });
    await writeFile(destination, gzipSync(await readFile(temporary), { level: 9 }));
    await rm(temporary, { force: true });
  } catch (error) { await rm(temporary, { force: true }); throw error; }
}
console.log('Local OCR worker, WASM cores and eng/chi_tra language files prepared.');
