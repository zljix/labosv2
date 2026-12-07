import {VoiceChecks} from './VoiceChecks';
import {ExtensionScene} from './ExtensionScene';
import {useState} from 'react';
import {appAsset} from '../platform/assets';
import {download} from '../project/archive';
import {extensionConfig, runExtension, type ExtensionId} from './extensionScenarios';
import {extensionResults, newExtensionWork, traceSlots, traceSlotTitle, type ExtensionWork} from './extensionWork';
import type {Draft} from './drafts';

export function ExtensionLab({id,d,change,disabled}:{
  id:ExtensionId; d:Draft; change:(patch:Partial<Draft>)=>void; disabled:boolean;
}) {
  const config = extensionConfig(id,d.path);
  const work = d.traceWorksheet ?? newExtensionWork(id,d.path);
  const slot = work.slot;
  const [message,setMessage] = useState('');
  const [cursor,setCursor] = useState({A:0,B:0,N:0});
  function update(patch:Partial<ExtensionWork>) { change({traceWorksheet:{...work,...patch}}); setMessage(''); }
  function capture() {
    try {
      runExtension(id,slot,work.settings,d.path);
      const selected={...work.selected}; delete selected[slot];
      update({captures:{...work.captures,[slot]:{...work.settings}},selected});
      setCursor(prev=>({...prev,[slot]:0}));
      setMessage(traceSlotTitle[slot]+' je izveden iz početnog stanja.');
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Provjeri postavke pokusa.'); }
  }
  const questions = [['one',config.questions[0]],['two',config.questions[1]],['comparison',config.compareQuestion]] as const;
  const grades = extensionResults(id,d.path,work);
  return <section className="g4-panel lesson-scene">
    <h2 id="g4-kontekst" tabIndex={-1}>{config.title}</h2><p>{config.context}</p>
    <details><summary>Raspored rada · 90 min</summary><ol>
      <li>0–10 min · Odredi ulaz, odluku i izlaz u prikazanom sustavu.</li>
      <li>10–25 min · Pročitaj zadane postavke i upiši predviđanje.</li>
      <li>25–50 min · Izvedi A i do 45. minute spremi prvi trag.</li>
      <li>50–75 min · Izvedi B iz istog početnog stanja uz traženu izmjenu.</li>
      <li>75–90 min · Ispitaj novi slučaj, usporedi označene retke i predaj zaključak.</li>
    </ol></details>
    {id==='Z3.5' && d.path==='us2' && <VoiceChecks value={work.precheck} disabled={disabled} onChange={precheck=>update({precheck})}/>}
    {config.audio?.map(a=><div key={a.src}><p>Prijepis · {a.label}</p><audio controls preload="none" src={appAsset(a.src)} aria-label={a.label}/></div>)}
    <fieldset disabled={disabled}><legend id="g4-pokus" tabIndex={-1}>Postavke i izvođenje</legend>
      <label>Predviđanje prije prvog pokusa<textarea maxLength={2000} value={work.prediction} onChange={e=>update({prediction:e.target.value})}/></label>
      <div className="g4-actions">{traceSlots.map(s=><button type="button" aria-pressed={s===slot} key={s}
        onClick={()=>update({slot:s,settings:{...(work.captures[s] ?? work.settings)}})}>{traceSlotTitle[s]}</button>)}</div>
      <p>{({A:config.instructionsA,B:config.instructionsB,N:config.instructionsN})[slot]}</p>
      <div className="g4-fields">{config.settings.filter(f=>!f.slots || f.slots.includes(slot)).map(field=><label key={field.key}>
        {field.label}{field.options ? <select value={work.settings[field.key]}
          onChange={e=>update({settings:{...work.settings,[field.key]:e.target.value}})}>
          {field.options.map(value=><option key={value}>{value}</option>)}</select> :
          <input value={work.settings[field.key]} maxLength={256} placeholder={field.placeholder}
            onChange={e=>update({settings:{...work.settings,[field.key]:e.target.value}})}/>}</label>)}</div>
      <button type="button" onClick={capture}>{work.captures[slot] ? 'Ponovi i zamijeni trag' : 'Izvedi i zabilježi trag'}</button>
      <span role="status">{message}</span>
    </fieldset>
    <h3 id="g4-rezultat" tabIndex={-1}>Zabilježeni tragovi</h3>
    {traceSlots.map(s=>{
      const settings=work.captures[s];
      if (!settings) return <p key={s}>{traceSlotTitle[s]} · čeka izvođenje</p>;
      const {columns,rows}=runExtension(id,s,settings,d.path);
      const index=work.selected[s];
      const csv=()=>[columns,...rows].map(row=>row.map(cell=>'"'+cell.replaceAll('"','""')+'"').join(';')).join('\r\n');
      return <details key={s} open={s===slot}><summary>{traceSlotTitle[s]} · {rows.length} redaka</summary>
        <ExtensionScene id={id} slot={s} trace={{columns,rows}} index={Math.min(cursor[s],rows.length-1)} disabled={false}
          onMove={i=>setCursor(prev=>({...prev,[s]:i}))}/>
        <div className="g4-scroll" role="region" aria-label={'Trag '+s} tabIndex={0}><table>
          <caption>{traceSlotTitle[s]} · odaberi redak za dokaz</caption>
          <thead><tr><th>Redak</th>{columns.map(c=><th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>{rows.map((row,i)=><tr key={i}><th scope="row"><button disabled={disabled} aria-pressed={index===i}
            type="button" aria-label={'Označi redak '+(i+1)+' · '+s}
            onClick={()=>{setCursor(prev=>({...prev,[s]:i}));update({selected:{...work.selected,[s]:i}});}}>{index===i?'✓ ':''}{i+1}</button></th>
            {row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody></table></div>
        <button type="button" onClick={()=>download(id+'-'+s+'.csv','\uFEFF'+csv(),'text/csv;charset=utf-8')}>Preuzmi trag {s} (CSV)</button>
      </details>;
    })}
    <fieldset disabled={disabled}><legend>Tumačenje traga</legend><p>Označi u tablicama A i B prvi redak u kojem se razlikuju odzivi sustava.</p>{questions.map(([key,label])=><label key={key}>{label}
      <input value={work[key]} maxLength={2000} onChange={e=>update({[key]:e.target.value})}/></label>)}</fieldset>
    <details><summary>Samoprovjera · {grades.filter(Boolean).length*2}/10 bodova</summary>
      <ul>{['Ponovljiv A',...config.criteria,'Ponovljiv B','Dokazana usporedba'].map((label,i)=><li key={label}>{label} · {grades[i]?2:0}/2</li>)}</ul>
    </details>
  </section>;
}
