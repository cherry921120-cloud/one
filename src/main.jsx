import React, { useState, useEffect, useRef, useId } from 'react';
import { createRoot } from 'react-dom/client';
import { Fish, FileText, CreditCard, Upload, ImagePlus, ScanLine, Plus, Trash2, Check, Download, Printer, RotateCw, Crop, Save, FolderOpen, X, Info, CheckCircle2, LoaderCircle, Layers, PencilLine, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { newBatch, dayDate, displayDate, moveDate, rackDate, recordsFor, parseLabel, makeDraft, readDraft, STORAGE_KEY, COUNT_TYPES, countText } from './model.js';
import { readPhoto, rotatePhoto } from './ocr.js';
import BreedingRecords from './BreedingRecords.jsx';
import OcrReadings from './OcrReadings.jsx';
import { rankReadings } from './ocr-processing.js';
import { CAGE_SHEET, CAGE_CROP, cageSlots } from './cage-layout.js';
import './styles.css';

const BASE = import.meta.env.BASE_URL;
function initialDraft() {
  try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) return readDraft(JSON.parse(raw)); } catch {}
  return { batches: [newBatch()], output: 'cage' };
}
function Field({ label, value = '', onChange, type = 'text', hint, wide, ...props }) {
  const id = useId();
  return <div className={`field ${wide ? 'wide' : ''}`}><label htmlFor={id}>{label}</label><input id={id} type={type} value={value} onChange={event => onChange(event.target.value)} {...props} />{hint && <span className="field-hint">{hint}</span>}</div>;
}
function CountField({ batch, onChange }) {
  const id = useId();
  return <div className="field wide"><label htmlFor={id}>隻數（選填）</label><div className="count-entry">
    <select id={id} aria-label="隻數類型" value={batch.countType} onChange={e => onChange({ countType: e.target.value })}>
      {Object.entries(COUNT_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select>
    <input aria-label="隻數" type="number" min="0" max="99999" placeholder="留白" value={batch.count} onChange={e => onChange({ count: e.target.value })} /><span>隻</span>
  </div></div>;
}
function DownloadFile(bytes, filename, type) {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function CageCardPreview({ card, slot }) {
  return <svg x={slot.x} y={slot.top} width={slot.width} height={slot.height}
    viewBox={`${CAGE_CROP.x} ${CAGE_CROP.top} ${CAGE_CROP.width} ${CAGE_CROP.height}`} overflow="hidden">
    <image href={`${BASE}templates/cage.png`} width="595.3" height="841.9" />
    <g fill="#111" fontFamily="serif">
      <rect x="220.4" y="136.4" width="148" height="32.5" fill="white" />
      <path d="M220.4 137.2H368.4 M220.4 168.1H368.4" fill="none" stroke="black" strokeWidth="0.75" />
      <text x="223" y="155" fontSize="12">隻數：</text>
      <rect x="296" y="290" width="211" height="36" fill="white" /><text x="300" y="304" fontSize="12">負責人：</text>
      <text x="300" y="322" fontSize="12">聯絡電話：33662505</text>
      {card && <g>
          <text x="249" y="128" fontSize="9">{card.approvalNo.slice(0, 18)}</text>
          <text x="407" y="128" fontSize="9">{card.cageNo.slice(0, 15)}</text>
          <text x="121" y="157" fontSize="7">{card.strain.slice(0, 38)}</text>
          <text x="264" y="156" fontSize="11">{countText(card)}</text>
          <text x="121" y="191" fontSize="10">{card.origin.slice(0, 9)}</text>
          <rect x="407" y="146" width="99" height="15" fill="white" />
          <text x="408" y="157" fontSize="8">{displayDate(moveDate(card))}</text>
          <rect x="258" y="179" width="108" height="15" fill="white" />
          <text x="259" y="191" fontSize="8">{displayDate(card.birthDate)}</text>
          <text x="121" y="224" fontSize="9">{card.purpose.slice(0, 24)}</text>
          <text x="419" y="224" fontSize="9">{card.investigator.slice(0, 8)}</text>
          <text x="87" y="271" fontSize="9">{card.femaleSource && `母：${card.femaleSource}`}</text>
          <text x="87" y="286" fontSize="9">{card.maleSource && `公：${card.maleSource}`}</text>
          <text x="350" y="303" fontSize="10">{card.responsible}</text>
      </g>}
    </g>
  </svg>;
}

function PaperPreview({ batch, type, cageBatches = [batch] }) {
  if (type === 'cage') return <div className="paper-sheet" aria-label="籠卡版面預覽">
    <svg viewBox={`0 0 ${CAGE_SHEET.width} ${CAGE_SHEET.height}`} role="img" aria-label="A4橫向四張籠卡版面">
      {cageSlots().map((slot, index) => <CageCardPreview key={index} card={cageBatches[index]} slot={slot} />)}
    </svg>
  </div>;
  const records = recordsFor(batch);
  return <div className="paper-sheet" aria-label="繁殖表版面預覽">
    <svg viewBox="0 0 595.3 841.9" role="img" aria-label="依原始Word表格的PDF版面">
      <image href={`${BASE}templates/breeding.png`} width="595.3" height="841.9" />
      <g fill="#111" fontFamily="serif">
          <text x="258" y="106" fontSize="10">{batch.origin}</text>
          <text x="449" y="106" fontSize="9">{batch.planNo.slice(0, 12)}</text>
          <text x="134" y="132" fontSize="9">{batch.maleSource}</text>
          <text x="137" y="158" fontSize="9">{batch.femaleSource}</text>
          <text x="173" y="184" fontSize="10">{displayDate(batch.birthDate)}</text>
          {records.slice(0, 20).map((record, i) => <g key={record.day} transform={`translate(0 ${i * 25.65})`}>
            <text x="61" y="279" fontSize="9">{displayDate(record.date)}</text>
            <text x="158" y="279" fontSize="9">{record.food}</text>
            <text x="254" y="279" fontSize="9">{record.death !== '' ? `${record.death}隻` : ''}</text>
          </g>)}
        {batch.demo && <g><rect x="199" y="61" width="199" height="26" fill="white" /><text x="297.6" y="79" textAnchor="middle" fontSize="14">動物繁殖紀錄表（示範）</text></g>}
      </g>
    </svg>
  </div>;
}

function App() {
  const [initial] = useState(initialDraft);
  const [batches, setBatches] = useState(initial.batches);
  const [activeId, setActiveId] = useState(initial.batches[0].id);
  const [output, setOutput] = useState(initial.output);
  const [step, setStep] = useState(1);
  const [previewType, setPreviewType] = useState('cage');
  const [scope, setScope] = useState('all');
  const [toast, setToast] = useState(null);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrReadings, setOcrReadings] = useState({});
  const [progress, setProgress] = useState({ progress: 0, status: '' });
  const [cropMode, setCropMode] = useState(false);
  const [crop, setCrop] = useState(null);
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfBytes, setPdfBytes] = useState(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [zoom, setZoom] = useState(false);
  const photoInput = useRef(null), draftInput = useRef(null), photoArea = useRef(null), cropStart = useRef(null);
  const generation = useRef(0);
  const active = batches.find(b => b.id === activeId) || batches[0];
  const visibleType = output === 'both' ? previewType : output;
  const cagePageStart = Math.floor(batches.findIndex(b => b.id === active.id) / CAGE_SHEET.cardsPerPage) * CAGE_SHEET.cardsPerPage;
  const previewCageBatches = scope === 'all' ? batches.slice(cagePageStart, cagePageStart + CAGE_SHEET.cardsPerPage) : [active];
  const activeReadings = ocrReadings[active.id] ? { ...ocrReadings[active.id], candidates: rankReadings(ocrReadings[active.id].candidates, active.labelMode, active.parentOrder) } : null;
  const notify = (text, error = false) => setToast({ text, error });

  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(makeDraft(batches, output))); } catch {} }, [batches, output]);
  useEffect(() => { if (toast) { const timer = setTimeout(() => setToast(null), 6500); return () => clearTimeout(timer); } }, [toast]);
  useEffect(() => {
    generation.current += 1;
    setPdfBytes(null); setPdfUrl(old => { if (old) URL.revokeObjectURL(old); return ''; });
  }, [batches, output, scope, activeId]);
  useEffect(() => { setCrop(null); setCropMode(false); }, [activeId]);

  function update(patch, id = active.id) { setBatches(all => all.map(b => b.id === id ? { ...b, ...patch } : b)); }
  function change(key) { return value => update({ [key]: value }); }
  function chooseOutput(value) { setOutput(value); if (value !== 'both') setPreviewType(value); }
  function addBatch() { const b = newBatch(batches.length + 1); setBatches(all => [...all, b]); setActiveId(b.id); setScope('all'); setStep(1); }
  function removeBatch() {
    if (active.photoUrl) URL.revokeObjectURL(active.photoUrl);
    const remaining = batches.filter(b => b.id !== active.id);
    if (!remaining.length) remaining.push(newBatch());
    setBatches(remaining); setActiveId(remaining[0].id);
  }
  async function addPhotos(files) {
    const accepted = [...files].filter(file => ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= 15 * 1024 * 1024);
    if (accepted.length !== files.length) notify('部分檔案未加入：請使用15MB以內的JPG、PNG或WebP照片。', true);
    if (!accepted.length) return;
    if (batches.length + accepted.length > 50) { notify('一次最多整理50缸，請先完成目前資料。', true); return; }
    const firstEmpty = !active.photoUrl;
    const additions = accepted.map((file, i) => ({ ...(i === 0 && firstEmpty ? active : newBatch(batches.length + i + (firstEmpty ? 0 : 1))), photoFile: file, photoUrl: URL.createObjectURL(file), photoName: file.name }));
    setBatches(all => firstEmpty ? [...all.map(b => b.id === active.id ? additions[0] : b), ...additions.slice(1)] : [...all, ...additions]);
    setActiveId(additions[0].id); setScope('all'); setOcrReadings(all => { const copy = { ...all }; additions.forEach(b => delete copy[b.id]); return copy; }); setStep(1);
  }
  function applyText(text = active.labelText, id = active.id, batch = active) {
    const suggestion = parseLabel(text, batch.labelMode, batch.parentOrder);
    setBatches(all => all.map(current => {
      if (current.id !== id) return current;
      const patch = Object.fromEntries(Object.entries(suggestion).filter(([key]) => !current[key]));
      const labelText = current.labelText && current.labelText !== batch.labelText ? current.labelText : text;
      return { ...current, labelText, ...patch };
    }));
    notify('標籤文字已整理，既有資料保持不變。請核對品系與日期。');
  }
  async function recognize() {
    if (!active.photoFile || ocrBusy) return;
    const batch = active;
    setOcrBusy(true); setProgress({ progress: 0, status: '準備辨識' });
    try {
      const result = await readPhoto(batch.photoFile, crop, setProgress, { language: batch.ocrLanguage, labelMode: batch.labelMode, parentOrder: batch.parentOrder });
      setOcrReadings(all => ({ ...all, [batch.id]: { candidates: result.candidates, selected: result.candidates[0]?.id } }));
      setBatches(all => all.map(current => {
        if (current.id !== batch.id) return current;
        const patch = Object.fromEntries(Object.entries(result.agreed).filter(([key]) => !current[key]));
        const labelText = current.labelText && current.labelText !== batch.labelText ? current.labelText : result.text;
        return { ...current, labelText, ...patch };
      }));
      if (!result.text) notify('未辨識到清楚文字。請先框選標籤，或直接輸入資料。', true);
      else notify('已完成3次辨識。多次一致的空白欄位已帶入，其他內容請比較候選後核對。');
    }
    catch { notify('照片辨識未完成。請確認網路後重試，或直接填寫下方資料。', true); }
    finally { setOcrBusy(false); }
  }
  async function rotate() {
    try { const file = await rotatePhoto(active.photoFile); URL.revokeObjectURL(active.photoUrl); update({ photoFile: file, photoUrl: URL.createObjectURL(file) }); setCrop(null); setOcrReadings(all => ({ ...all, [active.id]: null })); }
    catch (e) { notify(e.message, true); }
  }
  function point(event) {
    const rect = photoArea.current.getBoundingClientRect();
    return { x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) };
  }
  function startCrop(event) { if (!cropMode) return; const p = point(event); cropStart.current = p; setCrop({ ...p, w: 0, h: 0 }); event.currentTarget.setPointerCapture(event.pointerId); }
  function moveCrop(event) { if (!cropMode || !cropStart.current) return; const a = cropStart.current, b = point(event); setCrop({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) }); }
  function endCrop() { cropStart.current = null; }
  async function buildPdf() {
    if (pdfBusy) return;
    const currentGeneration = generation.current;
    setPdfBusy(true);
    try {
      const selected = scope === 'all' ? batches : [active];
      const { generatePdf } = await import('./pdf.js');
      const bytes = await generatePdf(selected, output);
      if (generation.current !== currentGeneration) { notify('資料已變動，請重新產生預覽。'); return; }
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      setPdfUrl(old => { if (old) URL.revokeObjectURL(old); return url; }); setPdfBytes(bytes); setStep(3);
    } catch (error) { notify(error.message || 'PDF產生失敗，請檢查資料後重試。', true); }
    finally { setPdfBusy(false); }
  }
  function filename() { return `${scope === 'all' ? `魚群${batches.length}缸` : (active.name || '魚群')}_${output === 'cage' ? '籠架卡' : output === 'breeding' ? '繁殖紀錄表' : '籠卡與繁殖紀錄表'}.pdf`.replace(/[\\/:*?"<>|]/g, '_'); }
  function saveDraft() { DownloadFile(JSON.stringify(makeDraft(batches, output), null, 2), '魚卡_資料草稿.json', 'application/json'); notify('草稿已匯出。照片不包含在JSON中，可在下次重新附上。'); }
  async function importDraft(event) {
    const file = event.target.files?.[0]; if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('草稿檔案過大，請選擇2MB以內的JSON。');
      const imported = readDraft(JSON.parse(await file.text()));
      batches.forEach(b => { if (b.photoUrl) URL.revokeObjectURL(b.photoUrl); });
      setBatches(imported.batches); setActiveId(imported.batches[0].id); setOutput(imported.output); setStep(2); notify('草稿已載入。');
    } catch (error) { notify(error.message || '草稿讀取失敗。', true); }
    event.target.value = '';
  }
  function loadDemo() {
    const b = { ...newBatch(batches.length + 1), name: '示範魚群', strain: 'demo:GFP', birthDate: '2026-10-01', labelMode: 'group', demo: true };
    setBatches(all => [...all, b]); setActiveId(b.id); setScope('current'); setOutput('both'); setStep(2); notify('已加入獨立示範魚群，輸出的表單會標示示範資料。');
  }

  const outputLabel = output === 'cage' ? '籠(架)卡' : output === 'breeding' ? '繁殖紀錄表' : '兩種表單';
  const FieldFor = (key, label, props = {}) => <Field key={key} label={label} value={active[key]} onChange={change(key)} {...props} />;

  return <>
    <header className="site-header"><div className="header-inner">
      <a className="brand" href={BASE} aria-label="魚卡首頁"><span className="brand-icon"><Fish size={27} strokeWidth={1.6} /></span><span>魚卡<span className="brand-en">FishCard</span></span></a>
      <div className="header-context">實驗魚群・表單工作台</div>
      <div className="header-actions"><button className="text-button" onClick={() => draftInput.current.click()}><FolderOpen size={16} />載入草稿</button><button className="button secondary small" onClick={saveDraft}><Save size={16} />儲存草稿</button></div>
    </div></header>

    <main className="app-shell">
      <section className="workspace-intro"><div><div className="eyebrow">FROM TANK TO PAPER</div><h1>魚群資料，整理成一張好用的表。</h1><p>上傳標籤照片、確認資料，下載符合原範本的列印 PDF。</p></div><span className="local-badge"><ShieldCheck size={16} />照片在此裝置辨識</span></section>

      <nav className="steps" aria-label="製表步驟">{[['照片與魚群', ImagePlus], ['資料與表單', PencilLine], ['預覽與匯出', Printer]].map(([title, Icon], index) => <button key={title} className={`step ${step === index + 1 ? 'active' : ''} ${step > index + 1 ? 'complete' : ''}`} onClick={() => setStep(index + 1)} aria-current={step === index + 1 ? 'step' : undefined}><span className="step-number">{step > index + 1 ? <Check size={16} /> : index + 1}</span><span>{title}</span><Icon size={18} className="step-icon" /></button>)}</nav>

      <div className="workspace-grid">
        <aside className="batch-sidebar">
          <div className="sidebar-heading"><span>魚群清單</span><span className="count-badge">{batches.length}</span></div>
          <div className="batch-list">{batches.map((batch, i) => <button key={batch.id} className={`batch-card ${batch.id === active.id ? 'selected' : ''}`} onClick={() => setActiveId(batch.id)}><span className="batch-thumb">{batch.photoUrl ? <img src={batch.photoUrl} alt="" /> : <Fish size={24} strokeWidth={1.4} />}</span><span className="batch-info"><strong>{batch.name || `第${i + 1}缸`}</strong><small>{batch.strain || (batch.photoName ? '照片已加入' : '待補充資料')}</small></span>{batch.id === active.id && <span className="selected-mark" />}</button>)}</div>
          <button className="add-batch" onClick={addBatch}><Plus size={17} />新增一缸</button>
          <div className="sidebar-tip"><Layers size={20} /><strong>一次整理多缸</strong><p>每張照片可分別補充資料，匯出時也能合併成一份 PDF。</p></div>
          <button className="text-button demo-button" onClick={loadDemo}>先試用示範資料</button>
        </aside>

        <section className="editor-column">
          <div className="editor-heading"><div><span className="section-kicker">正在編輯</span><h2>{active.name || '未命名魚群'}</h2></div><button className="icon-button subtle" onClick={removeBatch} title="刪除此缸" aria-label="刪除此缸"><Trash2 size={18} /></button></div>

          {step === 1 && <>
            <section className="panel upload-panel"><div className="panel-heading"><h3><ImagePlus size={18} />魚缸標籤照片</h3><span className="optional-tag">可多張上傳</span></div>
              {!active.photoUrl ? <div className={`dropzone ${dragging ? 'dragging' : ''}`} onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={e => { e.preventDefault(); setDragging(false); addPhotos(e.dataTransfer.files); }}><div className="upload-symbol"><Upload size={28} strokeWidth={1.5} /></div><strong>把魚缸照片拖曳到這裡</strong><p>也可以選擇檔案，從一張標籤開始。</p><button className="button primary" onClick={() => photoInput.current.click()}><ImagePlus size={17} />選擇照片</button><small>JPG、PNG、WebP，每張最多15MB</small></div> : <>
                <div className="photo-scroll"><div ref={photoArea} className={`photo-area ${cropMode ? 'cropping' : ''}`} onPointerDown={startCrop} onPointerMove={moveCrop} onPointerUp={endCrop} onPointerCancel={endCrop}><img src={active.photoUrl} alt={`${active.name}的魚缸標籤照片`} draggable={false} />{crop && <div className="crop-box" style={{ left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.w * 100}%`, height: `${crop.h * 100}%` }} />}</div></div>
                <div className="photo-toolbar"><span title={active.photoName}>{active.photoName}</span><div><button className={`button secondary small ${cropMode ? 'toggled' : ''}`} onClick={() => setCropMode(!cropMode)} aria-label="框選標籤" title="框選標籤"><Crop size={17} />框選標籤</button><button className="icon-button" onClick={rotate} disabled={ocrBusy} aria-label="旋轉照片" title="旋轉照片"><RotateCw size={17} /></button><button className="icon-button" onClick={() => setZoom(true)} aria-label="放大照片" title="放大照片"><ImagePlus size={17} /></button></div></div>
                {cropMode && <p className="inline-help">拖曳框選標籤範圍，辨識時只讀取框內文字。</p>}
                <div className="ocr-language"><label htmlFor="ocr-language">辨識內容</label><select id="ocr-language" value={active.ocrLanguage || 'eng'} onChange={e => change('ocrLanguage')(e.target.value)} disabled={ocrBusy}><option value="eng">英文魚系與日期（建議）</option><option value="mixed">中英混合（含中文標籤）</option></select></div><div className="recognize-row"><button className="button primary" disabled={ocrBusy} onClick={recognize}>{ocrBusy ? <LoaderCircle size={17} className="spin" /> : <ScanLine size={17} />}{ocrBusy ? '辨識中…' : '辨識照片文字'}</button><button className="text-button" onClick={() => photoInput.current.click()} disabled={ocrBusy}>加入其他照片</button></div>
                {ocrBusy && <div className="ocr-progress" role="status"><div><span>{progress.status || '準備辨識'}</span><span>{Math.round((progress.progress || 0) * 100)}%</span></div><progress max="1" value={progress.progress || 0} /></div>}
              </>}
              <div className="quiet-note"><Info size={15} /><span>先框選手寫標籤可減少魚缸背景干擾。辨識會比較3種處理結果，日期中的點與0仍請人工核對。</span></div>
            </section>

            <section className="panel"><div className="panel-heading"><h3>標籤文字</h3><span className="optional-tag">選填</span></div><div className="label-mode"><label htmlFor="label-mode">這張標籤記錄的是</label><select id="label-mode" value={active.labelMode} onChange={e => change('labelMode')(e.target.value)}><option value="parents">親代配對：母魚／公魚</option><option value="group">本缸魚系與出生日期</option></select></div>{active.labelMode === 'parents' && <div className="label-mode"><label htmlFor="parent-order">親魚排列</label><select id="parent-order" value={active.parentOrder || 'symbols'} onChange={e => change('parentOrder')(e.target.value)}><option value="symbols">依♀／♂或公母文字辨識</option><option value="female-first">上方母魚，下方公魚</option><option value="male-first">上方公魚，下方母魚</option></select></div>}<OcrReadings readings={activeReadings} onSelect={candidate => { update({ labelText: candidate.text }); setOcrReadings(all => ({ ...all, [active.id]: { ...all[active.id], selected: candidate.id } })); }} /><label className="sr-only" htmlFor="label-text">辨識出的標籤文字</label><textarea id="label-text" rows="4" value={active.labelText} onChange={e => change('labelText')(e.target.value)} placeholder="照片辨識結果會顯示在這裡，也可貼上或修改文字。" /><div className="textarea-footer"><small>親魚的日期會填入親代欄位，不會當成本批出生日期。</small><button className="text-button" onClick={() => applyText()}>套用文字</button></div></section>
            <div className="step-footer"><span>沒有照片也可以直接填資料。</span><button className="button primary" onClick={() => setStep(2)}>下一步：確認資料</button></div>
          </>}

          {step === 2 && <>
            <section className="panel"><div className="panel-heading"><h3>要製作哪一份表單？</h3><span className="optional-tag">可一起輸出</span></div><div className="output-choices" role="radiogroup" aria-label="輸出表單種類">{[['cage', '籠(架)卡', 'A4橫向四缸一頁・空位保留表格', CreditCard], ['breeding', '繁殖紀錄表', '出生起30天・第30天上架', FileText], ['both', '兩種都要', '合併為一份PDF', Layers]].map(([value, title, description, Icon]) => <button key={value} role="radio" aria-checked={output === value} className={`output-choice ${output === value ? 'chosen' : ''}`} onClick={() => chooseOutput(value)}><Icon size={21} /><strong>{title}</strong><small>{description}</small>{output === value && <CheckCircle2 size={17} className="choice-check" />}</button>)}</div></section>
            <section className="panel"><div className="panel-heading"><h3>魚群基本資料</h3><span className="optional-tag">未填欄位留白</span></div><div className="form-grid">
              {FieldFor('name', '魚缸／批次名稱', { placeholder: '用來辨識魚群與命名檔案' })}
              {FieldFor('strain', '品系', { placeholder: '例如 OXT:Gal4;UAS:TeNT-GFP' })}
              {FieldFor('birthDate', '本批魚出生日期', { type: 'date', hint: output !== 'cage' ? '繁殖表以此日期計算30天，出生當天算第1天。' : '用於計算出生第30天的移入日。' })}
              {FieldFor('origin', '來源／種魚來源', { placeholder: '留白也可以' })}
              {output !== 'cage' && FieldFor('species', '魚種', { placeholder: '斑馬魚' })}
            </div><div className="auto-date"><div><span>籠卡移入日</span><strong>{displayDate(moveDate(active)) || '填入出生日期後計算'}</strong></div><label className="checkbox-label"><input type="checkbox" checked={active.autoMove} onChange={e => update({ autoMove: e.target.checked, moveDate: moveDate(active) })} />自動填出生第30天</label></div>{!active.autoMove && <div className="form-grid date-override">{FieldFor('moveDate', '自訂移入日期（選填）', { type: 'date' })}</div>}
              {output !== 'cage' && <div className="auto-date"><div><span>繁殖表上架日</span><strong>{displayDate(rackDate(active)) || '填入出生日期後計算'}</strong></div><label className="checkbox-label"><input type="checkbox" checked={active.autoRack} onChange={e => update({ autoRack: e.target.checked, rackDate: rackDate(active) })} />填在第30天那一列</label></div>}{output !== 'cage' && !active.autoRack && <div className="form-grid date-override">{FieldFor('rackDate', '自訂上架日期（選填）', { type: 'date' })}</div>}
            </section>
            <section className="panel"><div className="panel-heading"><h3>親代資料</h3><span className="optional-tag">全部選填</span></div><p className="section-note">親魚出生日期與本批魚出生日期分開記錄。</p><div className="form-grid">{FieldFor('femaleSource', '母魚品系／來源', { placeholder: '母魚標籤的品系' })}{FieldFor('femaleBirth', '母魚出生日期', { type: 'date' })}{FieldFor('maleSource', '公魚品系／來源', { placeholder: '公魚標籤的品系' })}{FieldFor('maleBirth', '公魚出生日期', { type: 'date' })}</div></section>
            <section className="panel"><div className="panel-heading"><h3><SlidersHorizontal size={18} />表單補充資料</h3><span className="optional-tag">全部選填</span></div><p className="section-note">這些欄位會依原範本列印；沒有提供的資訊保持空白。</p><div className="form-grid">
              {output !== 'breeding' && <>{FieldFor('approvalNo', '動物實驗(課程)核准證書字號')}{FieldFor('cageNo', '籠號')}{FieldFor('purpose', '用途')}{FieldFor('investigator', '主持人')}{FieldFor('responsible', '負責人')}{FieldFor('expectedOutDate', '預計移出日', { type: 'date' })}<CountField batch={active} onChange={update} /></>}
              {output !== 'cage' && <>{FieldFor('planNo', '計畫編號')}{FieldFor('breeder', '繁殖人員', { hint: '未填時保留原表的空白簽名欄。' })}</>}
            </div>{output !== 'breeding' && <div className="field special-field"><label htmlFor="special-notes">特殊交待事項（選填）</label><textarea id="special-notes" rows="3" value={active.special} onChange={e => change('special')(e.target.value)} placeholder="親代資料會自動列入，也可補充其他事項。" /></div>}</section>
            {output !== 'cage' && <BreedingRecords batch={active} onChange={update} notify={notify} />}
            <div className="step-footer"><button className="text-button" onClick={() => setStep(1)}>回到照片</button><button className="button primary" disabled={pdfBusy} onClick={buildPdf}>{pdfBusy ? <LoaderCircle className="spin" size={17} /> : <FileText size={17} />}{pdfBusy ? '產生PDF中…' : '產生PDF預覽'}</button></div>
          </>}

          {step === 3 && <section className="panel export-panel"><div className="panel-heading"><div><span className="section-kicker">準備列印</span><h3 className="large">{outputLabel}</h3></div><span className="optional-tag">A4・原版範本</span></div><p className="section-note">先確認PDF中的資料與分頁，再下載或開啟列印。列印時選「實際大小／100%」。</p><div className="export-scope"><label htmlFor="export-scope">輸出範圍</label><select id="export-scope" value={scope} onChange={e => setScope(e.target.value)}><option value="current">目前這缸：{active.name}</option><option value="all">全部{batches.length}缸，合併輸出</option></select></div>{!pdfUrl ? <div className="export-empty"><FileText size={48} strokeWidth={1.1} /><h3>表單資料準備好了</h3><p>按下產生預覽，檢查實際PDF版面。</p><button className="button primary" onClick={buildPdf} disabled={pdfBusy}>{pdfBusy ? <LoaderCircle size={17} className="spin" /> : <FileText size={17} />}{pdfBusy ? '產生PDF中…' : '產生PDF預覽'}</button></div> : <><div className="export-buttons"><button className="button primary" onClick={() => DownloadFile(pdfBytes, filename(), 'application/pdf')}><Download size={17} />下載PDF</button><button className="button secondary" onClick={() => window.open(pdfUrl, '_blank', 'noopener,noreferrer')}><Printer size={17} />開啟列印版</button><button className="text-button" onClick={buildPdf} disabled={pdfBusy}><RotateCw size={15} />更新預覽</button></div><iframe title="PDF列印預覽" className="pdf-frame" src={pdfUrl} /></>}<div className="step-footer"><button className="text-button" onClick={() => setStep(2)}>回到資料編輯</button><span>匯出PDF不包含照片。</span></div></section>}
        </section>

        <aside className="preview-column"><div className="preview-sticky"><div className="preview-heading"><span>版面速覽</span><span className="live-label"><span />即時資料</span></div><div className="preview-tabs"><button className={visibleType === 'cage' ? 'active' : ''} onClick={() => { setPreviewType('cage'); if (output === 'breeding') chooseOutput('cage'); }}>籠(架)卡</button><button className={visibleType === 'breeding' ? 'active' : ''} onClick={() => { setPreviewType('breeding'); if (output === 'cage') chooseOutput('breeding'); }}>繁殖紀錄表</button></div><PaperPreview batch={active} type={visibleType} cageBatches={previewCageBatches} /><div className="preview-caption"><span>{visibleType === 'cage' ? 'A4・橫式' : 'A4・直式'}</span><span>{visibleType === 'cage' ? '四缸一頁・空位保留表格' : '第一頁速覽・完整PDF共2頁'}</span></div><div className="preview-note"><CheckCircle2 size={16} /><span>保留原表的欄位、框線與合併儲存格，補充欄位皆可留白。</span></div>{step !== 3 && <button className="button secondary full" onClick={buildPdf} disabled={pdfBusy}>{pdfBusy ? <LoaderCircle size={17} className="spin" /> : <FileText size={17} />}查看完整PDF</button>}</div></aside>
      </div>
      <footer className="workspace-footer"><span><Fish size={15} />FishCard 魚卡</span><span>照片不會上傳至GitHub或辨識伺服器，文字草稿保留在此瀏覽器。</span><a href="https://github.com/cherry921120-cloud/one" target="_blank" rel="noreferrer">GitHub 原始碼</a></footer>
    </main>
    <input ref={photoInput} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" multiple aria-label="上傳魚缸照片" onChange={e => { addPhotos(e.target.files); e.target.value = ''; }} />
    <input ref={draftInput} className="sr-only" type="file" accept="application/json,.json" aria-label="載入JSON草稿" onChange={importDraft} />
    {toast && <div className={`toast ${toast.error ? 'error' : ''}`} role={toast.error ? 'alert' : 'status'}>{toast.error ? <Info size={18} /> : <CheckCircle2 size={18} />}<span>{toast.text}</span><button onClick={() => setToast(null)} aria-label="關閉通知"><X size={16} /></button></div>}
    {zoom && <div className="modal-backdrop" onClick={() => setZoom(false)}><div className="image-modal" role="dialog" aria-modal="true" aria-label="放大魚缸照片" onClick={e => e.stopPropagation()}><button className="modal-close icon-button" onClick={() => setZoom(false)} aria-label="關閉照片"><X /></button><img src={active.photoUrl} alt={active.name} /></div></div>}
  </>;
}

createRoot(document.getElementById('root')).render(<App />);
