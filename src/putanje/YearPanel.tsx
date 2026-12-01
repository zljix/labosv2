import {cleanCollectionSources} from '../platform/collectionPrivacy';
import type {Project} from '../project/model';
import {download} from '../project/archive';
import {wordLines} from '../grade4/report';
import {annualContext,answerFile,noteFiles,yearPart} from './yearProject';
import {yearProfile} from './yearGrading';
import {kindName} from './plan';

export function YearPanel({p,changePart,save,busy=false}:{p:Project;changePart?:(i:number)=>void;save?:(file:string,text:string)=>void;busy?:boolean}) {
  const ctx=annualContext(p);
  if(!ctx)return null;
  const {lesson:l,refs}=ctx,profile=yearProfile(ctx.key);
  const hours=[l.firstKind,l.secondKind].map((k,i)=>(i+1)+'. sat · '+kindName(k));
  function proofLines() {
    return refs.flatMap((r,i)=>{
      try {
        const part=yearPart(p,i);
        cleanCollectionSources(part);
        return [r.track.toUpperCase()+' · '+r.exercise,...Object.entries(part.files)
          .filter(([name])=>name===part.entryFile||/^(pokus-(prije|poslije|povratak)\.json|.*\.txt)$/.test(name))
          .flatMap(([name,value])=>{
            if(name.endsWith('.json')){
              try{
                const trial=JSON.parse(value);
                const ops=trial.network?.actions??trial.mqtt?.actions??trial.station?.actions;
                return [name,'Spremljen pokus · '+Object.keys(trial.files??{}).length+' izvornih datoteka',
                  ...(ops?ops.map((op:unknown)=>JSON.stringify(op)):Object.entries(trial.inputs??{}).map(([k,v])=>k+' · '+JSON.stringify(v)))];
              }catch{return [name+' · nečitljiva snimka'];}
            }
            return [name,...value.split('\n')];
          })];
      }catch{return [r.exercise+' · dio je nečitljiv'];}
    });
  }
  return <article className="lesson-content">
    <h2>{l.id} · {l.title}</h2><p>{l.task}</p><p><strong>Dokaz za nastavnika</strong> {l.proof}</p>
    <p>Za svaki dio pokreni odgovarajući program i spremi pokus prema kriterijima. U zapisnik upiši svoja mjerenja i zaključak.</p>
    {refs.map((r,i)=><div key={r.track+r.exercise}><strong>{r.track.toUpperCase()} · {r.exercise}</strong>
      {changePart&&refs.length>1&&<button disabled={busy||i===ctx.active} onClick={()=>changePart(i)}>{i===ctx.active?'Otvoren dio':'Otvori dio'} {i+1}</button>}
      <ul>{profile.contract.selected.filter(c=>c.part===i).map(c=><li key={c.id}>{c.description} ({c.maxPoints} b.)</li>)}</ul></div>)}
    {hours.map((label,i)=><label key={label}>{label} · zapisnik
      <textarea maxLength={4000} readOnly={!save} value={p.files[noteFiles[i]]??''} onChange={e=>save?.(noteFiles[i],e.target.value)}/></label>)}
    <label>{profile.contract.question} (2 b.)<input inputMode="decimal" maxLength={32} readOnly={!save}
      value={p.files[answerFile]??''} onChange={e=>save?.(answerFile,e.target.value)}/></label>
    <button onClick={()=>download(l.id+'_Zapisnik.docx',wordLines([ctx.track.toUpperCase()+' · '+l.id+' · '+l.title,l.task,l.proof,
      ...hours.flatMap((h,i)=>[h,p.files[noteFiles[i]]||'—']),profile.contract.question,p.files[answerFile]||'—',...proofLines()]),'application/vnd.openxmlformats-officedocument.wordprocessingml.document')}>Preuzmi zapisnik obaju sati za Word</button>
    {!changePart&&<details><summary>Predani programi i snimke pokusa</summary><pre>{proofLines().join('\n')}</pre></details>}
  </article>;
}
