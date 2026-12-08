import {useState} from 'react';
import {strFromU8,unzipSync} from 'fflate';
import {download,importProject} from '../project/archive';
import {importDraft,jsonDraft} from '../grade4/drafts';
import {Trace} from '../grade4/iot/TrialTrace';
import type {RowView} from '../grade4/iot/definitions';
import {pathNames} from '../grade4/catalog';
import {fourthLesson,thirdLesson} from './plan';

function unpack(bytes:Uint8Array){
  let total=0;
  const seen=new Set<string>();
  return unzipSync(bytes,{filter:file=>{
    if(seen.has(file.name)||seen.size>=64)throw Error('Neispravan popis datoteka.');
    seen.add(file.name);
    total+=file.originalSize;
    if(total>32_000_000)throw Error('Predaja je prevelika za lokalni pregled.');
    return file.name==='podaci.json'||/^(predaja|pocetno)\/[^/]+\.(json|zip)$/i.test(file.name);
  }});
}
export function annualReview(bytes:Uint8Array){
  if(bytes.length>16_000_000)throw Error('Predaja je prevelika.');
  const entries=unpack(bytes);
  if(!entries['podaci.json'])throw Error('Odaberi ZIP iz odjeljka Inačice za predaju.');
  const meta=JSON.parse(strFromU8(entries['podaci.json']));
  const scope=String(meta.scope).split('/');
  const fourth=scope[0]==='osobni';
  const [track,id]=fourth?scope.slice(1):scope;
  const lesson=track==='iot2'||track==='us2'?fourthLesson(track,id):
    track==='iot'||track==='us'?thirdLesson(track,id):undefined;
  if(!lesson)throw Error('Nepoznata putanja ili oznaka dvosata.');
  const parts=Object.keys(entries).filter(n=>n.startsWith('pocetno/')).map(name=>{
    const file=name.slice(8),end=entries['predaja/'+file];
    if(!end)throw Error('Nedostaje završni rad za '+file);
    const read=(data:Uint8Array)=>{
      if(track==='iot2'||track==='us2')return jsonDraft(importDraft(strFromU8(data),track,id));
      const project=importProject(data,file);
      return Object.entries(project.files).filter(([key])=>!key.endsWith('.hex')&&!key.endsWith('-build.json')).map(([key,v])=>key+'\n'+v).join('\n\n');
    };
    const start=read(entries[name]),final=read(end);
    const traces:{slot:string;source:string;rows:RowView[]}[]=[];
    const changes:string[]=[];
    if(track==='us2'||track==='iot2'){
      const initial=JSON.parse(start),result=JSON.parse(final);
      for(const key of ['source','api','model','orm','inputs','note','experiments','iotWork','fieldA','fieldB','networkA','networkB','station','traceWorksheet']){
        if(JSON.stringify(initial[key])!==JSON.stringify(result[key]))changes.push(key);
      }
      const captures=result.iotWork?.captures;
      for(const slot of ['A','B','N']){
        if(captures?.[slot])traces.push({slot,source:captures[slot].source,rows:captures[slot].rows});
      }
    }
    return {file,start,end:final,traces,changes};
  });
  if(!parts.length)throw Error('Nedostaje početna inačica.');
  return {subject:track==='iot2'||track==='us2'?pathNames[track]:track==='us'?'Ugradbeni sustavi 1':'Internet stvari 1',id,title:lesson.title,at:String(meta.at),parts};
}

export function AnnualReview(){
  const [work,setWork]=useState<ReturnType<typeof annualReview>>();
  const [note,setNote]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  return <details><summary>Lokalni pregled godišnje predaje · IoT i US</summary>
    <label>ZIP iz odjeljka „Inačice za predaju” <input type="file" accept=".zip" disabled={busy} onChange={async e=>{
      const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(!file)return;
      setBusy(true);setError('');setWork(undefined);setNote('');
      try{if(file.size>16_000_000)throw Error('Najveći paket je 16 MB.');setWork(annualReview(new Uint8Array(await file.arrayBuffer())));}
      catch(ex){setError(String(ex));}finally{setBusy(false);}
    }}/></label>
    {error&&<p role="alert">{error}</p>}
    {work&&<article><h3>{work.subject} · {work.id} · {work.title}</h3>
      <p>Inačica spremljena {work.at}</p>
      {work.parts.map(part=><section key={part.file}><h4>{part.file}</h4>
        <p>{part.start===part.end?'Početni i završni rad su jednaki.':'Zabilježena je izmjena rada.'}</p>
        {part.changes.length>0&&<p>Promijenjena polja · {part.changes.join(', ')}</p>}
        {part.traces.map(trace=><details key={trace.slot}><summary>{trace.slot==='N'?'Neovisna provjera':'Pokus '+trace.slot}</summary><pre>{trace.source}</pre><Trace rows={trace.rows}/></details>)}
        <details><summary>Početni rad</summary><pre>{part.start}</pre></details>
        <details><summary>Završni rad i spremljeni tragovi</summary><pre>{part.end}</pre></details>
      </section>)}
      <label>Lokalna nastavnikova bilješka<textarea value={note} maxLength={3000} onChange={e=>setNote(e.target.value)}/></label>
      <button disabled={!note.trim()} onClick={()=>download(work.id+'-lokalni-pregled.json',JSON.stringify({subject:work.subject,id:work.id,title:work.title,at:work.at,note},null,2),'application/json')}>Preuzmi bilješku o ovoj inačici</button>
    </article>}
  </details>;
}
