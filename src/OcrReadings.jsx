import React from 'react';
import { CheckCircle2 } from 'lucide-react';

export default function OcrReadings({ readings, onSelect }) {
  if (!readings?.candidates?.length) return null;
  return <div className="ocr-readings">
    <div className="ocr-readings-heading"><strong>比較辨識結果</strong><span>原圖、增強對比、去除背景</span></div>
    <div className="ocr-candidate-grid">{readings.candidates.map(candidate => <button key={candidate.id} className={`ocr-candidate ${readings.selected === candidate.id ? 'selected' : ''}`} aria-pressed={readings.selected === candidate.id} aria-label={`選擇${candidate.method}辨識結果`} onClick={() => onSelect(candidate)}><span className="candidate-name">{candidate.method}{readings.selected === candidate.id && <CheckCircle2 size={14} />}</span><span className="candidate-text">{candidate.text || '未讀到清楚文字'}</span><small>可整理出{candidate.fieldCount}個欄位</small></button>)}</div>
    <p>切換候選會更新下方文字框；核對後按「套用文字」。只有多次辨識一致的空白欄位會自動帶入。</p>
  </div>;
}
