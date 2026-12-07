import { useState } from 'react';
import { download } from '../project/archive';
import { scanMs, type Trace, type Event } from './runtime';
import { emptyPacking, packingCells, packingHeaders, packingRows, packingTrials, type PackingWorksheet, type PackingTrial } from './packingWorksheet';

export function CycleReader({trace,events,packing}:{trace:Trace[];events:Event[];packing:boolean}) {
  const [cursor,setCursor] = useState(0);
  if (!trace.length) return <p>Za pregled pojedinog ciklusa pokreni panel i izvedi najmanje jedan ciklus.</p>;
  const i = Math.min(cursor,trace.length-1), row = trace[i];
  let at = i;
  const event = events.find(e=>{ if (at<e.cycles) return true; at-=e.cycles; return false; });
  const values = [['START na panelu',event?.controls.START],['Ulazna slika I1',row.inputs.I1],
    ...(packing ? [['Meta na B1',event?.controls.B1],['Ulazna slika I3',row.inputs.I3],['RUN (M4)',row.outputs.M4]] : []),
    ['Naredba Q1',row.outputs.Q1],['Odziv trošila H1',row.loads.H1]] as const;
  return <details><summary>Pregled ulaza, procesne slike i odziva po ciklusima</summary>
    <p>Pomakni se kroz spremljena očitanja svojeg programa. Stanje tipkala i mete opisuje pobudu na panelu, a ulaznu sliku određuje i virtualni spoj.</p>
    <label>Ciklus {row.cycle} · {row.ms} ms · razmak {scanMs} ms
      <input type="range" min="0" max={trace.length-1} value={i} onChange={e=>setCursor(Number(e.target.value))}/></label>
    <div className="plc-actions"><button disabled={i===0} onClick={()=>setCursor(i-1)}>Prethodni ciklus</button>
    <button disabled={i===trace.length-1} onClick={()=>setCursor(i+1)}>Sljedeći ciklus</button></div>
    <div className="plc-trace"><table className="plc-table"><thead><tr>{values.map(([k])=><th key={String(k)}>{k}</th>)}{packing && <th>CV</th>}</tr></thead>
      <tbody><tr>{values.map(([k,v])=><td key={String(k)}>{Number(Boolean(v))}</td>)}{packing && <td>{row.count}</td>}</tr></tbody></table></div>
  </details>;
}
export function PackingLab({saved,change}:{saved?:PackingWorksheet;change:(v:PackingWorksheet)=>void}) {
  const w=saved ?? emptyPacking(), recorded = w.runs[w.trial], rows=packingRows(w.trial,w.motorConnected), row=rows[w.cycle];
  const compared = packingTrials.flatMap(trial=>{
    const lead = w.runs[trial];
    return lead === undefined ? [] : [{trial,lead,trace:packingRows(trial,lead)}];
  });
  function update(patch: Partial<PackingWorksheet>) { change({...w,...patch}); }
  function csv() {
    const body = [ ['pokus','vod_pogona',...packingHeaders],
      ...rows.map(r=>[w.trial,w.motorConnected?'spojen':'otvoren',...packingCells(r)]) ];
    download('PLC10-pakiranje-'+w.trial+'.csv','\uFEFF'+body.map(r=>r.join(';')).join('\r\n'),'text/csv;charset=utf-8');
  }
  return <details><summary>Radionica pakiranja · ciklus od 10 ms</summary>
    <p>Otvaraš ogledni profil iz radnog lista. Kutija je prisutna i pripremljena, AUTO je uključen, a PV = 3 označuje tri predmeta po kutiji. Oba pokusa počinju iz mirovanja s praznim brojilom CV. Q1 upravlja pogonom trake, a Q2 svjetiljkom PUNO.</p>
    <p>START se javlja u 10. i 70. ms. B1 prepoznaje predmete uzlaznim bridovima. Profil B pritišće STOP u 50. ms. U trećem profilu na istome se mjestu izvodi RESET.</p>
    <label>Predvidi što će CV učiniti kod novog START-a dok je B1 još aktivan
      <textarea maxLength={500} value={w.prediction} onChange={e=>update({prediction:e.target.value})}/></label>
    <label>Profil pokusa<select value={w.trial} onChange={e=>{
      const trial=e.target.value as PackingTrial;
      update({trial, cycle:0, motorConnected:w.runs[trial] ?? true});
    }}>{packingTrials.map(s=><option key={s}>{s}</option>)}</select></label>
    <label><input type="checkbox" checked={w.motorConnected} onChange={e=>{
      const runs={...w.runs}; delete runs[w.trial];
      update({motorConnected:e.target.checked,runs,cycle:0});
    }}/>Vod od izlaza Q1 do pogona je spojen</label>
    <div className="plc-actions"><button disabled={!w.prediction.trim()} onClick={()=>update({cycle:0,runs:{...w.runs,[w.trial]:w.motorConnected}})}>Izvedi i zabilježi {w.trial}</button>
      {recorded !== undefined && <button onClick={csv}>Preuzmi CSV · {w.trial}</button>}</div>
    {recorded!==undefined && <>
      <label>Ciklus {w.cycle} · {row.ms} ms<input type="range" min="0" max="10" value={w.cycle} onChange={e=>update({cycle:Number(e.target.value)})}/></label>
      <div className="plc-actions"><button disabled={w.cycle===0} onClick={()=>update({cycle:w.cycle-1})}>Korak unatrag</button><button disabled={w.cycle===10} onClick={()=>update({cycle:w.cycle+1})}>Korak naprijed</button></div>
      <p role="status">U {row.ms}. ms CV = {row.cv}, RUN = {Number(row.run)}, naredba TRAKA = {Number(row.belt)}, pogon {row.motor?'radi':'miruje'}, PUNO = {Number(row.full)}.</p>
      <div className="plc-trace"><table className="plc-table"><caption>Trag profila {w.trial}</caption>
        <thead><tr>{packingHeaders.map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r,i)=><tr key={r.ms} style={w.cycle===i?{outline:'2px solid currentColor',outlineOffset:'-2px'}:undefined}>{packingCells(r).map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody>
      </table></div>
    </>}
    {compared.length>=2 && <div className="plc-trace"><table className="plc-table">
      <caption>Usporedba spremljenih profila u 50., 70. i 90. ms</caption>
      <thead><tr>{['t (ms)','Profil','Vod pogona','CV','TRAKA (Q1)','Pogon','PUNO (Q2)'].map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{[5,7,9].flatMap(i=>compared.map(({trial,lead,trace})=>{
        const r=trace[i];
        return <tr key={trial+i}><td>{r.ms}</td><td>{trial}</td><td>{lead?'spojen':'otvoren'}</td>
          <td>{r.cv}</td><td>{Number(r.belt)}</td><td>{Number(r.motor)}</td><td>{Number(r.full)}</td></tr>;
      }))}</tbody></table>
      {compared.some(({lead})=>lead!==compared[0].lead) && <p>Za usporedbu samo naredbi STOP i RESET ponovi profile s jednakim spojem pogona.</p>}
    </div>}
    <label>Prvi razlaz i zaključak
      <textarea maxLength={1500} placeholder="Usporedi CV, TRAKU i PUNO u 50. i 90. ms. Navedi koji signal potvrđuje odziv pogona." value={w.conclusion} onChange={e=>update({conclusion:e.target.value})}/></label>
  </details>;
}
