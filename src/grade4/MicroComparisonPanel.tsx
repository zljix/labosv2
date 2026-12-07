import { download } from '../project/archive';
import { buttonTrace, emptyMicro, microFeedback, microTables, pulse, type MicroLesson, type MicroWork } from './microComparison';

export function MicroComparison({id,work,change,disabled}:{
  id:MicroLesson;work?:MicroWork;change:(work:MicroWork)=>void;disabled:boolean;
}) {
  const w = work ?? emptyMicro;
  const adc = id === 'U1.2';
  const set = (patch:Partial<MicroWork>) => change({...w,...patch});
  const tables = microTables(id,w);
  const title = adc ? 'Na kojem ADC kodu izlaz prvi put smije raditi?' : 'Što dva filtra računaju kao pritisak?';
  const marks = adc ? [2456,2457,2458] : buttonTrace(pulse(5)).map(r=>r.ms);
  function csv() {
    const rows = tables.flatMap(t=>[[t.caption],t.headers,...t.rows,[]]);
    const content = rows.map(r=>r.map(s=>'"'+s.replaceAll('"','""')+'"').join(';')).join('\r\n');
    download(id+'-dodatni-pokus.csv','\uFEFF'+content,'text/csv;charset=utf-8');
  }
  return <section className="g4-panel"><details><summary>Dodatni pokus · {title}</summary>
    <p>{adc
      ? 'ADC ima kodove od 0 do 4095. Kod 2457 iznosi točno 60 % raspona. Program treba uključiti omogućeni izlaz čim dosegne taj prag. Skalirani PWM dobiva se zaokruživanjem izraza 255 × kod / 4095.'
      : 'Uzlazni brid nastaje pri promjeni razine s 0 na 1. Pravilo A broji prvi uzlazni brid odmah, a idući smije brojiti tek 30 ms nakon zadnjeg prihvaćenog brida. Pravilo B čeka da nova razina potraje punih 30 ms. Na istoj vremenskoj oznaci najprije potvrđuje protekli interval, zatim čita novu razinu.'}</p>
    <fieldset disabled={disabled}><legend>Predviđanje i pokusi A i B</legend>
      <label>{adc ? 'Predvidi izlaze pri kodovima 2456, 2457 i 2458 uz uvjet „barem 60 %”.'
        : 'Pritisak počinje u 100. ms i završava u 105. ms. Koje pravilo povećava brojač?'}
        <textarea maxLength={2000} value={w.prediction} onChange={e=>set({prediction:e.target.value,a:false,b:false,control:false,unseenRun:false})}/></label>
      <div className="g4-actions">
        <button type="button" disabled={!w.prediction.trim()} onClick={()=>set({a:true})}>
          {adc?'Izvedi A · strogi prag (>)':'Izvedi A · razmak bridova'}</button>
        <button type="button" disabled={!w.a} onClick={()=>set({b:true})}>
          {adc?'Ponovi kao B · uključivi prag (≥)':'Ponovi kao B · stabilna razina'}</button>
      </div>
      {w.b && <label>{adc?'Označi prvi različiti ADC kod':'Označi vrijeme prvog različitog brojača'}
        <select value={w.first} onChange={e=>set({first:e.target.value})}><option value="">Odaberi redak</option>
          {marks.map(m=><option key={m} value={m}>{m}{adc?'':' ms'}</option>)}</select></label>}
    </fieldset>
    {tables.map((table,i)=><div className="g4-scroll" key={table.caption} tabIndex={0} role="region" aria-label={table.caption}>
      <table><caption>{table.caption}</caption><thead><tr>{table.headers.map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{table.rows.map(row=><tr key={row[0]}>{row.map((cell,j)=>j===0
          ? <th key={j} scope="row">{cell}{i===0 && w.first===cell?' ◀':''}</th> : <td key={j}>{cell}</td>)}</tr>)}</tbody>
      </table></div>)}
    {w.b && <fieldset disabled={disabled}><legend>Neovisna provjera iz početnog stanja</legend>
      <label>{adc?'Koju naredbu očekuješ pri kodu 2730 uz uključivo pravilo i omogućen rad?'
        :'Novi pritisak traje od 100 do 140 ms. U kojoj milisekundi B potvrđuje pritisak?'}
        <input type="number" step={1} value={w.answer} onChange={e=>set({answer:e.target.value,control:false,unseenWidth:0,unseenPrediction:'',unseenRun:false})}/></label>
      <button type="button" disabled={!w.answer.trim()} onClick={()=>set({control:true})}>{adc?'Ispitaj 2730 i onemogućeni izlaz':'Ispitaj pritisak od 40 ms'}</button>
      {!adc && w.control && <div>
        <button type="button" onClick={()=>{
          const widths=Array.from({length:51},(_,i)=>10+i).filter(n=>n!==40 && n!==w.unseenWidth);
          set({unseenWidth:widths[Math.floor(Math.random()*widths.length)],unseenPrediction:'',unseenRun:false});
        }}>Zadaj novo trajanje</button>
        {w.unseenWidth>0 && <><label>Koliki će brojač B biti nakon pritiska od {w.unseenWidth} ms?
          <select value={w.unseenPrediction} onChange={e=>set({unseenPrediction:e.target.value,unseenRun:false})}>
            <option value="">Odaberi</option><option>0</option><option>1</option></select></label>
          <button type="button" disabled={!w.unseenPrediction} onClick={()=>set({unseenRun:true})}>Provjeri novo trajanje</button></>}
      </div>}
      <label>{adc ? 'Objasni kako isti zaokruženi PWM može dati različitu izlaznu naredbu.' : 'Koji uvjet svaki program čeka prije brojanja? Objasni na odabranom retku.'}
        <textarea maxLength={2000} value={w.explanation} onChange={e=>set({explanation:e.target.value})}/></label>
    </fieldset>}
    <div role="status">{microFeedback(id,w).map(line=><p key={line}>{line}</p>)}</div>
    {tables.length>0 && <button type="button" onClick={csv}>Preuzmi tragove dodatnog pokusa (CSV)</button>}
    {work && <p>Odgovori i tragovi dodatnog pokusa ulaze u Word zapisnik ove vježbe.</p>}
  </details></section>;
}
