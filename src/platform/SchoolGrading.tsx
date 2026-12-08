import {useEffect,useRef,useState} from 'react';
import {SchoolApi,type SchoolBinding} from './schoolSync';
import SchoolFeedback from './SchoolFeedback';
import {schoolTime} from './SchoolWork';
import {gradingObservations} from './gradingObservations';
import {collectionScores, CollectionScoreLine} from '../grading/CollectionScores';

const labels:Record<string,string>={not_enabled:'Ova inačica zadatka nema službeno bodovanje.',unsupported:'Provjera za ovaj cilj još nije podržana.',not_requested:'Provjera nije u redu. Zatraži provjeru spremljene revizije.',queued:'Spremljena revizija čeka provjeru.',running:'Provjera spremljene revizije je u tijeku.',technical_error:'Tehnička pogreška servisa. Bodovi nisu dodijeljeni.',execution_limit:'Dosegnuto je ograničenje izvođenja. Bodovi nisu dodijeljeni.',superseded:'Provjeru je zamijenila novija spremljena revizija.'};
const legacyInputProfiles=['24O-v2-button@1','24B-button-led@1','23E-button-led@1','24O-v5-regulator@1','24I-regulator@1'];
export function gradingLabel(g:any):string{
  if(!g)return 'Još nema potvrđenog rezultata';
  const mark=g.grade==null?'':' · službena ocjena '+g.grade;
  if(g.teacherReview?.stationScores)return g.teacherReview.points+' / 10 bodova · automatska provjera i nastavnik'+mark;
  if(g.stationReviewPending&&g.automaticPoints!=null)return 'Automatski potvrđeno '+g.automaticPoints+' / 4 · 6 bodova čeka nastavnički pregled';
  if(g.teacherReview?.action==='correct')return `${g.teacherReview.points} / ${g.teacherReview.maxPoints} bodova · nastavnička korekcija`+mark;
  if(g.points!==null&&g.points!==undefined)return `${g.points} / ${g.maxPoints} potvrđenih bodova${g.status==='program_error'?' · pogreška programa':''}`+mark;
  return labels[g.status]??'Rezultat nije dostupan.';
}
export function GradingReport({grading}:{grading:any}){
  const report=grading?.report,review=grading?.teacherReview;
  const observations=report?gradingObservations(report,grading?.profileId):[];
  const profileId = grading?.profileId ?? report?.profileId;
  const published = typeof profileId === 'string' && /^26C-(iot|us|urs-lv)-([A-Z0-9.]+)@([1-9]\d*)$/.exec(profileId);
  const groups = published && typeof report?.points === 'number' && Array.isArray(report.criteria)
    ? collectionScores(published[1] + '/' + published[2], report.criteria, Number(published[3])) : [];
  if(grading?.profileId?.startsWith('29D-')&&report?.criteria)return <div className="school-grade-result">
    <strong>{gradingLabel(grading)}</strong>
    <ul>{report.criteria.map((c:any)=>{
      const manual=c.id==='izvedba'||c.id==='tumacenje';
      const pts=manual?review?.stationScores?.[c.id]:c.points;
      return <li key={c.id}>{manual?'Nastavnik':'Automatski'} · {pts==null?'čeka pregled':pts+' / '+c.maxPoints} · {c.description}
        {(!manual||pts==null)&&<p>{c.explanation}</p>}</li>;
    })}</ul>{review&&<p>{review.author.displayName} · {review.reason}</p>}</div>;
  return <div className="school-grade-result"><strong>{gradingLabel(grading)}</strong>
    <p className="lesson-small">{grading?.gradeScale?'Pragovi ove dodjele: '+grading.gradeScale.map((t:number,i:number)=>(i+2)+' od '+t+' %').join(' · '):'Bodovi se odnose na kriterije objavljene uz ovu inačicu vježbe.'}</p>
    {legacyInputProfiles.includes(grading?.profileId??report?.profileId)&&<p role="note">Ova ranija rubrika tipkala ili regulatora ima poznato ograničenje: unaprijed pripremljen vremenski izlaz može proći bez ovisnosti o upravljačkom ulazu. Izvorni rezultat ostaje sačuvan. Nastavnik može zabilježiti dodatni pregled ili obrazloženu korekciju; za novu dodjelu dostupna je odgovarajuća 24P rubrika.</p>}
    {grading?.revision&&<p>Inačica rada za ovaj rezultat · revizija {grading.revision}.</p>}
    {review&&<p>{review.action==='correct'?`Izvorni automatski bodovi: ${grading.points??'nema potvrđenog rezultata'}${grading.points==null?'':' / '+grading.maxPoints}.`:'Vraćeno je automatsko bodovanje.'} {review.reason}<br/><small>{review.author.displayName} · {schoolTime(review.createdAt)}</small></p>}
    {(report?.message||grading?.message)&&<p>{report?.message??grading.message}</p>}
    {report?.provenance?.model==='PLC-700-R5'&&report.provenance.rubric===2&&
      Number.isSafeInteger(report.provenance.experimentCycles?.A)&&Number.isSafeInteger(report.provenance.experimentCycles?.B)&&
      <p>Pokus A: {report.provenance.experimentCycles.A} ciklusa · Pokus B: {report.provenance.experimentCycles.B} ciklusa.
        {Number.isSafeInteger(report.provenance.firstDifferentCycle)?' Prvi različiti ciklus: '+report.provenance.firstDifferentCycle+'.':
          report.provenance.experimentCycles.A>0&&report.provenance.experimentCycles.B>0?' Nema razlike u uspoređenim signalima.':' Pokusi još nisu oba spremljena.'}
      </p>}
    {!!groups.length && <div>
      {review?.action === 'correct' && <small>Automatski bodovi prije nastavničke korekcije</small>}
      <CollectionScoreLine groups={groups}/>
    </div>}
    {report?.criteria&&<details><summary>Kriteriji i objašnjenja</summary><ul>{report.criteria.map((c:any)=><li key={c.id}><b>{c.points} / {c.maxPoints}</b> · {c.description}<br/><small>{c.explanation}</small></li>)}</ul></details>}
    {observations.length>0&&<details><summary>Opažanja po scenarijima</summary><ul>{observations.map((s,i)=><li key={i}>{s.title}: {s.status==='passed'?'potvrđen':s.status==='failed'?'nije potvrđen':'zabilježena opažanja'}<ul>{s.details.map((line,j)=><li key={j}>{line}</li>)}</ul></li>)}</ul></details>}
  </div>;
}
export default function SchoolGrading({binding,revision,saved,rubric,initialGrade,onResult,expanded=true}:{initialGrade?:any;onResult?:(grading:any)=>void;expanded?:boolean;binding:Pick<SchoolBinding,'attemptId'|'userId'|'origin'>;revision:number;saved:boolean;rubric?:any}){
  const api=useRef(new SchoolApi()),[grading,setGrading]=useState<any>(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const cached=useRef(initialGrade),listener=useRef(onResult);
  cached.current=initialGrade; listener.current=onResult;
  useEffect(()=>{
    let cancelled=false,running=false,last=JSON.stringify(cached.current);
    setGrading(cached.current);setError('');
    async function poll(){
      if(running||cancelled||document.visibilityState==='hidden'||binding.origin!==location.origin)return;running=true;
      try{await api.current.session(binding.userId);const s=await api.current.request('grading&id='+binding.attemptId+'&revision='+revision);
        if(!cancelled){setGrading(s.grading);setError('');const now=JSON.stringify(s.grading);
          if(now!==last){last=now;listener.current?.(s.grading);}}}
      catch(e){if(!cancelled){setError((e as Error).message);if([401,403].includes((e as any).status))setGrading(undefined);}}
      finally{running=false;}
    }
    void poll();const timer=setInterval(()=>void poll(),5000);const visible=()=>{if(document.visibilityState==='visible')void poll();};document.addEventListener('visibilitychange',visible);
    return()=>{cancelled=true;clearInterval(timer);document.removeEventListener('visibilitychange',visible);};
  },[binding.attemptId,binding.userId,binding.origin,revision]);
  return <section className="school-grading" aria-label="Moji službeni bodovi"><h4>Moji bodovi</h4>
    {rubric&&<details className="school-published-contract" hidden={!expanded}><summary>Objavljeni službeni uvjeti ove dodjele · {rubric.profileId??'opisna rubrika'}</summary><p>{rubric.instructions}</p>{Array.isArray(rubric.criteria)&&<ul>{rubric.criteria.map((c:any)=><li key={c.id}>{c.description} · {c.maxPoints} bodova</li>)}</ul>}</details>}
    <div role="status" aria-live="polite">{expanded?<GradingReport grading={grading}/>:<p><strong>{gradingLabel(grading)}</strong>{grading?.revision?` · spremljena revizija ${grading.revision}`:''}</p>}</div>
    {!saved&&<p>Ovo je rezultat prethodno spremljene revizije. Lokalne izmjene još nemaju potvrđene bodove.</p>}
    {error&&<p role="alert">{error}{initialGrade && grading && ' Prikazan je posljednji spremljeni rezultat ove revizije.'}</p>}
    {expanded&&grading&&!['not_enabled','unsupported'].includes(grading.status)&&<button disabled={busy||!saved||['queued','running'].includes(grading.status)} onClick={()=>{
      setBusy(true);setError('');void(async()=>{try{await api.current.session(binding.userId);const value=await api.current.request('request-grade',{attemptId:binding.attemptId,expectedRevision:revision,requestKey:crypto.randomUUID()});setGrading(value.grading);}catch(e){setError((e as Error).message);}finally{setBusy(false);}})();
    }}>Provjeri spremljenu reviziju / ponovi</button>}
    <p hidden={!expanded} className="lesson-small">Bodove potvrđuje školski poslužitelj za prikazanu reviziju. Završetak zaključava sadržaj; provjera može završiti naknadno.</p>
    <div hidden={!expanded}><SchoolFeedback attemptId={binding.attemptId} revision={revision}/></div>
  </section>;
}
