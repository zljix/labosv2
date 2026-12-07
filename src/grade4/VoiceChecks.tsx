import {T1Samples} from './T1Samples';
import {initialPrecheck,latestT1Observations,precheckRows,touchHeadings,touchPoints,wireChoices,type VoicePrecheck, type VoiceWire} from './voicePrecheck';

export function VoiceChecks({value,disabled,onChange}:{value?:VoicePrecheck;disabled:boolean;onChange:(work:VoicePrecheck)=>void}) {
  const work=value ?? initialPrecheck();
  const next=touchPoints[work.touches.length];
  const rows=precheckRows(work);
  return <details>
    <summary>Predprovjera · dva dodira i senzor T1 (10–25 min)</summary>
    <fieldset disabled={disabled}><legend>Virtualni spoj prikaza i dodira</legend>
      <p>Počni s ugašenim lampama. Za sliku poveži izlaz upravljača s ulazom prikaza, a za koordinate izlaz dodira s ulazom upravljača.
        Na zaslonu 320 × 240 tipka Ploče počinje u x = 40, a tipka Klupa u x = 160. Tipke za uključivanje zauzimaju retke 70–149.</p>
      <div className="g4-fields">{(['display','touch'] as const).map(key=><label key={key}>
        {key==='display'?'Izlaz slike upravljača':'Izlaz koordinata dodira'}<select value={work[key]} onChange={e=>onChange({...work,[key]:e.target.value as VoiceWire})}>
          {wireChoices.map(option=><option key={option} value={option}>{option || 'Nespojeno'}</option>)}
        </select>
      </label>)}</div>
      <p>Prikaz · {work.display==='Ulaz prikaza'?'prima sliku':'bez slike'} · Koordinate · {work.touch==='Ulaz upravljača'?'stižu do upravljača':'prekid'}</p>
      {next ? <button type="button" onClick={()=>onChange({...work,touches:[...work.touches,{display:work.display,touch:work.touch}]})}>Pošalji dodir ({next.join(', ')})</button>
        : <button type="button" onClick={()=>onChange({...work,touches:[]})}>Ponovi dva dodira iz stanja (0, 0)</button>}
    </fieldset>
    {rows.length>0 && <div className="g4-scroll"><table><caption>Trag dodira u učionici</caption>
      <thead><tr>{touchHeadings.map(c=><th key={c} scope="col">{c}</th>)}</tr></thead>
      <tbody>{rows.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody></table></div>}
    <T1Samples note={work.t1Notes} disabled={disabled} onSave={notes=>onChange({...work,t1Notes:latestT1Observations(notes)})}/>
    {work.t1Notes && <ul aria-label="Priložena očitanja T1">{work.t1Notes.split('\n').map(line=><li key={line}>{line}</li>)}</ul>}
    <label>Kako graf prikazuje 08:04 i 08:06 i što možeš zaključiti o temperaturi?
      <textarea disabled={disabled} maxLength={1000} value={work.interpretation??''} onChange={e=>onChange({...work,interpretation:e.target.value})}/>
    </label>
  </details>;
}
