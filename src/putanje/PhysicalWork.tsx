import {useState} from 'react';
import type { Draft } from '../grade4/drafts';
import { encodeEvidence, readAttachments, maxEvidence, type Attachment } from './physical';
import {benchChecks,benchSpec,emptyBench,type Sample} from './stationWorksheet';

const blank=():Sample=>({label:'',first:'',second:''});
function download(file:Attachment){
  const bytes=Uint8Array.from(atob(file.data),c=>c.charCodeAt(0));
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
  const link=document.createElement('a');link.download=file.name;link.href=url;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
export function BenchSummary({d}:{d:Draft}){
  const spec=benchSpec(d.unit)!,work=d.bench??emptyBench(),files=d.attachments??[];
  const check=benchChecks(d.unit,work,files,d.note);
  return <section><p>{spec.point} ({spec.unit}).</p>
    <table><thead><tr><th>Mjerno mjesto ili uvjet</th><th>{spec.first}</th><th>{spec.second}</th><th>Opažanje</th></tr></thead>
      <tbody>{work.rows.map((r,i)=><tr key={i}><td>{r.label}</td><td>{r.first}</td><td>{r.second}</td><td>{r.observation}</td></tr>)}</tbody></table>
    <p>{spec.calculation} · {work.result||'nije uneseno'}</p>
    {check.missing.length>0&&<p>Potrebno priložiti · {check.missing.join(', ')}</p>}
    {files.map(f=><p key={f.name}><button onClick={()=>download(f)}>Preuzmi {f.role||'prilog'} · {f.name}</button></p>)}
    <p>Obrazloženje učenika · {d.note||'nije uneseno'}</p></section>;
}
export function PhysicalWork({d,change,busy,run}:{
  d:Draft;change:(p:Partial<Draft>)=>void;busy:boolean;run:(task:()=>Promise<void>)=>void;
}){
  const spec=benchSpec(d.unit)!,work=d.bench??emptyBench(),files=d.attachments??[];
  const rows=Array.from({length:Math.max(spec.rows,work.rows.length)},(_,i)=>work.rows[i]??blank());
  const checks=benchChecks(d.unit,work,files,d.note);
  const [role,setRole]=useState(spec.files[0]??'Dodatni prilog');
  function edit(i:number,field:keyof Sample,value:string){
    change({bench:{...work,rows:rows.map((r,j)=>i===j?{...r,[field]:value}:r)}});
  }
  return <section className="g4-panel"><h2 id="g4-pokus" tabIndex={-1}>Rad na školskoj postaji</h2>
    <p><b>Oprema</b> · {spec.equipment}</p><p><b>Mjerna točka</b> · {spec.point} ({spec.unit}).</p>
    <p>Za svaki red navedi uvjet ili mjesto mjerenja. {spec.metric==='raw'?'Dodirni tri različite označene točke i prepiši X i Y iz digitalizatora.':d.unit.startsWith('Š-U9')?'Izvedi isti niz podražaja u simulatoru i na postaji. Prebroji promjene stanja releja u oba traga.':'Prije pokusa upiši očekivanje ili referentno očitanje. Nakon pokusa upiši stvarno očitanje.'}
    {spec.metric==='binary'?' Upotrijebi 1 za uključeno, dopušteno ili prepoznato te 0 za suprotan ishod.':''}</p>
    <fieldset disabled={busy}><legend>Mjerna tablica · {spec.unit}</legend>
      {rows.map((row,i)=><div key={i} className="g4-fields"><label>Uvjet ili mjesto {i+1}<input maxLength={120} value={row.label} onChange={e=>edit(i,'label',e.target.value)}/></label>
        {(['first','second'] as const).map(k=><label key={k}>{spec[k]} {i+1} ({spec.unit})<input inputMode="decimal" maxLength={40} value={row[k]} onChange={e=>edit(i,k,e.target.value)}/></label>)}
        <label>Opažanje {i+1}<input maxLength={400} value={row.observation??''} onChange={e=>edit(i,'observation',e.target.value)}/></label></div>)}
      <button disabled={rows.length>=24} onClick={()=>change({bench:{...work,rows:[...rows,blank()]}})}>Dodaj mjerni red</button>
      {rows.length>spec.rows&&<button onClick={()=>change({bench:{...work,rows:rows.slice(0,-1)}})}>Ukloni posljednji red</button>}
      <label>{spec.calculation}<input inputMode="decimal" maxLength={40} value={work.result} onChange={e=>change({bench:{...work,result:e.target.value}})}/></label>
    </fieldset>
    <p id="g4-rezultat" tabIndex={-1}>{checks.complete?'Mjerna tablica je popunjena.':'Potrebni su označeni mjerni parovi ('+spec.rows+' ili više) u navedenoj jedinici.'} {checks.calculated?'Izračun odgovara tablici.':'Provjeri izračun prema vrijednostima iz tablice.'}</p>
    <fieldset disabled={busy}><legend>Dokazi izvedbe · do 3 MiB ukupno</legend>
      <label>Vrsta priloga<select aria-label="Vrsta priloga" value={role} onChange={e=>setRole(e.target.value)}>{[...spec.files,'Dodatni prilog'].map(r=><option key={r}>{r}</option>)}</select></label>
      <label>Dodaj dokaz<input type="file" multiple onChange={e=>{
        const selected=Array.from(e.target.files??[]);e.target.value='';
        run(async()=>{
          if(selected.reduce((n,f)=>n+f.size,0)>maxEvidence)throw Error('Odabrani prilozi prelaze 3 MiB.');
          if(selected.some(f=>!f.size))throw Error('Odaberi datoteku koja sadrži dokaz.');
          const add=await Promise.all(selected.map(async f=>({...await encodeEvidence(f),role})));
          change({attachments:readAttachments([...files,...add])});
        });
      }}/></label>
      {files.map((f,i)=><p key={f.name}>{f.name} <label>Vrsta dokaza<select aria-label={'Vrsta dokaza za '+f.name} value={f.role??'Dodatni prilog'} onChange={e=>change({attachments:files.map((v,j)=>j===i?{...v,role:e.target.value}:v)})}>{[...spec.files,'Dodatni prilog'].map(r=><option key={r}>{r}</option>)}</select></label> <button onClick={()=>change({attachments:files.filter((_,idx)=>idx!==i)})}>Ukloni {f.name}</button></p>)}
    </fieldset>
    {checks.missing.length>0&&<p>Još treba priložiti · {checks.missing.join(', ')}</p>}
    <p>U zapisniku objasni što si očekivao, što si opazio i što može objasniti odstupanje. Nastavnik potvrđuje praktičnu izvedbu i obrazloženje.</p>
  </section>;
}
