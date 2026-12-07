import { useState } from 'react';
import { download } from '../project/archive';
import { lightResponse } from '../grade4/lightTiming';
import {
  classroomMeasures, classroomTrace, firstLightDifference, lightStages, lightTraceHeadings,
  lowerFor, resultText, samplesFor, traceCells, type ClassroomRow, type ClassroomWork, type LightStage,
} from './classroomLight';

const titles: Record<LightStage,string> = {
  M:'M · ručni prioritet', 'R-A':'R-A · početni pragovi', 'R-B':'R-B · promjena praga', N:'N · novi ulazak',
};
function StepChart({rows, selected}: {rows:ClassroomRow[]; selected:number}) {
  const x = (n: number) => 105 + n * 350/(rows.length - 1);
  const y = (base:number, on:boolean) => base - (on ? 22 : 0);
  return <svg viewBox="0 0 480 125" role="img" aria-label="Izlazi obaju regulatora po sekundama. Brojčane vrijednosti su u tablici." style={{width:'100%',maxWidth:680}}>
    <line x1={x(selected)} x2={x(selected)} y1="8" y2="100" stroke="currentColor" strokeDasharray="3 4"/>
    {(['single','dual'] as const).map((output,i) => {
      const base = 40 + i * 48;
      const path = rows.map((r,j) => j === 0 ? 'M '+x(0)+' '+y(base,r[output]) :
        ' H '+x(j)+' V '+y(base,r[output])).join('');
      return <g key={output}>
        <text x="0" y={base - 7} fill="currentColor" fontSize="13">{i===0?'Jedan prag':'Dva praga'}</text>
        <text x="88" y={base} fill="currentColor" fontSize="11">0</text>
        <text x="88" y={base-22} fill="currentColor" fontSize="11">1</text>
        <path d={path} fill="none" stroke={i===0?'#006c73':'#a54b13'} strokeWidth="3" />
      </g>;
    })}
    {rows.map(r=><text key={r.second} x={x(r.second)} y="111" textAnchor="middle" fill="currentColor" fontSize="12">{r.second}</text>)}
    <text x="455" y="124" textAnchor="end" fill="currentColor" fontSize="11">t (s)</text>
  </svg>;
}
export function ClassroomLightLab({work,change,disabled,unit}:{
  work:ClassroomWork; change:(value:ClassroomWork)=>void; disabled:boolean; unit:string;
}) {
  const [cursor,setCursor] = useState(0);
  const [preview,setPreview] = useState<LightStage | null>(null);
  const stage = disabled ? preview ?? work.stage : work.stage, lower = lowerFor(stage,work);
  const trial = work.trials[stage] ?? {ran:false,predicted:''};
  const rows = classroomTrace(samplesFor(stage),lower);
  const single = classroomMeasures(rows,'single'), dual = classroomMeasures(rows,'dual');
  const selected = Math.min(cursor,rows.length-1);
  const firstDifference = firstLightDifference(work);
  const revised = classroomTrace(samplesFor('R-B'),work.lower);
  function csv() {
    const data = [
      ['pokus','jedan_prag_lx','donji_prag_lx','gornji_prag_lx',...lightTraceHeadings],
      ...rows.map(row=>[stage,'300',String(lower),'350',...traceCells(row)]),
    ];
    download(unit+'-rasvjeta-'+stage+'.csv','\uFEFF'+data.map(row=>row.join(';')).join('\r\n'),'text/csv;charset=utf-8');
  }
  return <details className="g4-panel">
    <summary><strong>Radionica · Rasvjeta pri ulasku u učionicu</strong></summary>
    <p>P = 1 znači da je osoba u učionici. L je osvijetljenost u luksima, a Q = 1 označuje upaljenu svjetiljku. Svaki niz kreće iz Q = 0. U načinu AUTO prazna učionica gasi obje svjetiljke.</p>
    <p>Uz prisutnost jedan prag uključuje svjetlo ispod 300 lx. Regulator s dva praga uključuje na donjoj granici i ispod nje, gasi na 350 lx i iznad toga, a između pamti prethodni Q. Ručna naredba ima prednost do povratka u AUTO.</p>
    <p>Na nizu R dopuštene su najviše tri promjene Q i najviše 2 s od prvog ulaska do svjetla. Na N provjeri isti rok pri točnoj graničnoj vrijednosti.</p>
    <label>Niz za ispitivanje
      <select value={stage} onChange={e=>{
        const next = e.target.value as LightStage;
        if (disabled) setPreview(next); else change({...work,stage:next});
        setCursor(0);
      }}>
        {lightStages.map(s=><option key={s} value={s}>{titles[s]}</option>)}
      </select>
    </label>
    {stage === 'R-B' && <label>Promijeni samo donji prag s 250 na 295 lx
      <select disabled={disabled} value={work.lower} onChange={e=>{
        const trials = {...work.trials}; delete trials['R-B']; delete trials.N;
        change({...work, lower:Number(e.target.value), trials, marked:''});
      }}>{[250,275,295].map(n=><option key={n} value={n}>{n} lx</option>)}</select>
    </label>}
    <p>Jedan prag 300 lx · dva praga {lower}/350 lx · oba početna izlaza 0.</p>
    <div className="g4-scroll"><table><caption>{titles[stage]} · ulazi i očitani izlazi</caption>
      <thead><tr>{lightTraceHeadings.map(c=><th key={c} scope="col">{c}</th>)}</tr></thead>
      <tbody>{rows.map((row,i)=><tr key={i} style={trial.ran && i===selected?{outline:'2px solid currentColor',outlineOffset:'-2px'}:undefined}>
        {traceCells(row).map((cell,j)=><td key={j}>{j<4 || trial.ran ? cell : '—'}</td>)}
      </tr>)}</tbody></table></div>
    <label>U kojoj će sekundi pri prvom boravku osobe u učionici svjetlo s dva praga prvi put biti upaljeno?
      <select value={trial.predicted} disabled={disabled || trial.ran} onChange={e=>change({...work,trials:{...work.trials,[stage]:{ran:false,predicted:e.target.value}}})}>
        <option value="">Odaberi predviđanje</option>{rows.map(r=><option key={r.second} value={r.second}>{r.second} s</option>)}
        <option value="bez">Bez odziva u prvom boravku</option>
      </select>
    </label>
    <div className="g4-actions">
      <button disabled={disabled || !trial.predicted || (stage==='R-B' && (!work.trials['R-A']?.ran || lower===250)) || (stage==='N' && !work.trials['R-B']?.ran)}
        onClick={()=>{change({...work,trials:{...work.trials,[stage]:{...trial,ran:true}}});setCursor(0);}}>
        Pokreni {stage} iz Q = 0</button>
      {trial.ran && <button onClick={csv}>Preuzmi trag {stage} (CSV)</button>}
    </div>
    {stage === 'R-B' && !work.trials['R-A']?.ran && <p>Prvo izvedi R-A s početnim pragovima.</p>}
    {stage === 'N' && !work.trials['R-B']?.ran && <p>Prvo izvedi R-B. Novi niz nasljeđuje njegov donji prag.</p>}
    {trial.ran && <>
      <label>Redak traga · {selected} s<input type="range" min="0" max={rows.length-1} value={selected} onChange={e=>setCursor(Number(e.target.value))}/></label>
      <StepChart rows={rows} selected={selected}/>
      <div className="g4-scroll"><table><caption>Odziv od ulaska do prvoga svjetla tijekom istog boravka</caption>
        <thead><tr>{['Pragovi (lx)','Promjene Q','Ulazak','Prvo svjetlo','Odziv','Rok 2 s'].map(c=><th key={c}>{c}</th>)}</tr></thead>
        <tbody>{[{m:single,label:'300'},{m:dual,label:lower+'/350'}].map(({m,label})=>{
          return <tr key={String(label)}><td>{String(label)}</td><td>{m.switches}</td><td>{resultText(m.entry)}</td>
            <td>{resultText(m.on)}</td><td>{resultText(m.elapsed)}</td><td>{m.elapsed !== null && m.elapsed <= 2 ? 'zadovoljen' : 'izvan roka'}</td></tr>;
        })}</tbody></table></div>
      <details><summary>Odziv releja od promjene zahtjeva</summary>
        <p>Zahtjev prati ručnu naredbu ili u AUTO prisutnost i granicu od 300 lx. Mjeri se od promjene zahtjeva do odziva releja s dva praga, dok isti zahtjev još traje.</p>
        <div className="g4-scroll"><table><thead><tr><th>Zahtjev</th><th>Promjena zahtjeva (ms)</th><th>Odziv releja (ms)</th><th>Trajanje do odziva</th></tr></thead>
          <tbody>{dual.events.map(e=><tr key={e.inputMs}><td>{e.on?'Uključi':'Isključi'}</td><td>{e.inputMs}</td><td>{e.outputMs ?? '—'}</td><td>{lightResponse(e)}</td></tr>)}</tbody>
        </table></div>
      </details>
      <p role="status">{trial.predicted === (dual.on === null ? 'bez' : String(dual.on)) ? 'Predviđanje odgovara tragu.' : 'Usporedi svoje predviđanje s prvim svjetlom tijekom prisutnosti.'}</p>
    </>}
    {work.trials['R-B']?.ran && <>
      <div className="g4-scroll"><table><caption>Isti niz R prije i poslije promjene donjeg praga</caption>
        <thead><tr><th>t (s)</th><th>L (lx)</th><th>Q · R-A (250/350)</th><th>Q · R-B ({work.lower}/350)</th></tr></thead>
        <tbody>{classroomTrace(samplesFor('R-A'),250).map((r,i)=><tr key={i}>
          <td>{r.second}</td><td>{r.lux}</td><td>{Number(r.dual)}</td>
          <td>{Number(revised[i].dual)}</td></tr>)}</tbody>
      </table></div>
      <label>Prvi redak R na kojem se Q s dva praga promijenio između pokusa A i B
        <select value={work.marked} disabled={disabled} onChange={e=>change({...work,marked:e.target.value})}>
          <option value="">Označi redak</option>{samplesFor('R-A').map((_,i)=><option key={i} value={i}>{i} s</option>)}
          <option value="isti">Oba traga su jednaka</option>
        </select>
      </label>
      {work.marked && <p role="status">{work.marked === (firstDifference===null?'isti':String(firstDifference)) ?
        'Oznaka odgovara usporedbi R-A i R-B.' : 'Usporedi oba izlaza s dva praga od početka niza R.'}</p>}
    </>}
    <label>Zaključak za učionicu, skladište i prodavaonicu
      <textarea maxLength={2000} disabled={disabled} value={work.conclusion} onChange={e=>change({...work,conclusion:e.target.value})}
        placeholder="Navedi izmijenjeni prag, prvi razlaz i broj prijelaza. Kako ćeš provjeriti zahtjeve u druga dva prostora?"/>
    </label>
  </details>;
}
