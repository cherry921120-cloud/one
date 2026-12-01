import React from 'react';
import { CheckCircle2, Dices } from 'lucide-react';
import { recordsFor, displayDate, simulateDeaths, deathSummary } from './model.js';

export default function BreedingRecords({ batch, onChange, notify }) {
  const records = recordsFor(batch);
  const summary = deathSummary(batch.deaths);
  const isSimulation = batch.deathSimulation?.simulated === true;
  const mode = batch.simulationMode || 'perDay';

  function generate() {
    try {
      const generated = simulateDeaths({ mode, startMin: batch.simulationStartMin ?? '7', startMax: batch.simulationStartMax ?? '9' });
      onChange(generated);
      notify(`已產生模擬死亡數：${generated.deathSimulation.zeroDays}天為0隻，第${generated.deathSimulation.startDay}天開始有死亡。`);
    } catch (error) { notify(error.message, true); }
  }

  function editDeath(index, value) {
    const deaths = [...batch.deaths]; deaths[index] = value;
    onChange({ deaths, ...(isSimulation ? { deathSimulation: { ...batch.deathSimulation, manuallyEdited: true } } : {}) });
  }

  return <section className="panel">
    <div className="panel-heading"><h3>30天繁殖紀錄</h3><span className="optional-tag">死亡隻數可逐日填寫</span></div>
    <div className="feeding-rules"><span><b>1–7天</b>無</span><span><b>8–14天</b>草履蟲</span><span><b>15–21天</b>混餵</span><span><b>22天起</b>豐年蝦</span></div>
    <p className="section-note">備註欄維持空白，不產生時間。死亡數可手動填入，或用下方功能產生模擬資料。</p>

    <div className="mortality-simulator">
      <div className="simulator-heading"><h4><Dices size={18} />模擬死亡數</h4><span className="simulation-tag">PDF會標示模擬資料</span></div>
      <div className="simulator-fields">
        <div className="field simulator-mode"><label htmlFor="simulation-mode">5～10隻的計算方式</label><select id="simulation-mode" value={mode} onChange={e => onChange({ simulationMode: e.target.value })}><option value="perDay">每個有死亡日5～10隻</option><option value="total">整段30天合計5～10隻</option></select></div>
        <div className="field"><label htmlFor="simulation-start-min">最早開始日</label><div className="day-input"><span>第</span><input id="simulation-start-min" type="number" min="1" max="22" value={batch.simulationStartMin ?? '7'} onChange={e => onChange({ simulationStartMin: e.target.value })} /><span>天</span></div></div>
        <div className="field"><label htmlFor="simulation-start-max">最晚開始日</label><div className="day-input"><span>第</span><input id="simulation-start-max" type="number" min="1" max="22" value={batch.simulationStartMax ?? '9'} onChange={e => onChange({ simulationStartMax: e.target.value })} /><span>天</span></div></div>
      </div>
      <p className="simulator-rule">在所選範圍抽出第一個死亡日，之後隨機分布至第30天。整份30天中，18～21天填0隻，開始日前也計入0隻。</p>
      {mode === 'total' && <p className="simulator-constraint">合計模式下，要同時滿足零死亡日占60～70%，至少需要9個死亡日。因此實際合計會是9～10隻，20～21天填0隻。</p>}
      <div className="simulator-actions"><span>會取代目前的死亡隻數，生成後仍可手動調整。</span><button className="button primary" onClick={generate} disabled={!records.length}><Dices size={17} />{isSimulation ? '重新產生模擬死亡數' : '產生模擬死亡數'}</button></div>
      {isSimulation && <div className="simulation-result" role="status"><strong>目前為模擬資料{batch.deathSimulation.manuallyEdited ? '（已手動調整）' : ''}</strong><span>{summary.zeroDays}天為0隻（{Math.round(summary.zeroDays / 30 * 100)}%），{summary.nonzeroDays}天有死亡，合計{summary.totalDeaths}隻。</span>{summary.firstDeathDay > 0 && <span>第一個死亡日：第{summary.firstDeathDay}天（{displayDate(records[summary.firstDeathDay - 1]?.date)}）。</span>}</div>}
    </div>

    {!records.length ? <div className="empty-records">填入本批魚出生日期後，即可產生30天日期、食物與模擬死亡數。</div> : <>
      <div className="record-actions"><button className="text-button" onClick={() => onChange({ deaths: Array(30).fill('0'), deathSimulation: null })}><CheckCircle2 size={15} />確認全期無死亡，填0</button><button className="text-button muted" onClick={() => onChange({ deaths: Array(30).fill(''), deathSimulation: null })}>清空死亡數</button></div>
      <div className="records-scroll"><table className="records-table"><thead><tr><th>天數</th><th>日期</th><th>餵食</th><th>死亡隻數</th><th>上架日期</th></tr></thead><tbody>{records.map((record, i) => <tr key={record.day}><td><span className="day-label">{record.day}</span></td><td>{displayDate(record.date)}</td><td>{record.food}</td><td><div className="death-input"><input type="number" min="0" max="9999" aria-label={`第${record.day}天死亡隻數`} placeholder="留白" value={batch.deaths[i]} onChange={e => editDeath(i, e.target.value)} /><span>隻</span></div></td><td>{displayDate(record.rackDate) || '—'}</td></tr>)}</tbody></table></div>
    </>}
  </section>;
}
