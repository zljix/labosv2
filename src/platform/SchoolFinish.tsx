import {annualContext,noteFiles} from '../putanje/yearProject';
import { nativeId } from '../dvosati/native';
import { evidenceLabels, firstEvidence } from '../dvosati/firstLesson';
import {SchoolNetworkEvidence} from './SchoolNetworkEvidence';
import {networkSubmission} from '../network/submissionEvidence';
import {labSaved} from '../lessons/CaptureButtons';
import {labIds, type LabId} from '../lessons/ursLab';
import {savedTrial,responseFile} from '../grading/snapshot';
import {encodeWord,isCollectionTask} from './CollectionSubmission';
import {createPortal} from 'react-dom';
import {useEffect,useRef,useState} from 'react';
import {parseProject,type Project} from '../project/model';
import {SchoolApi,schoolFingerprint,type SchoolBinding,type SchoolWorkState} from './schoolSync';
import {GradingReport} from './SchoolGrading';

function evidenceSummary(work:SchoolWorkState) {
  const definition=work.assignment.task.definition, project=work.snapshot.project;
  const year=annualContext(project);
  if(year)return year.lesson.id+' · '+noteFiles.map((f,i)=>(i+1)+'. sat: '+(project.files[f]?.trim()?'upisan zapisnik':'nedostaje zapisnik')).join(' · ');
  if(nativeId(project)==='C1-01') return evidenceLabels.map((l,i)=>l+' · '+firstEvidence(project,i)).join(' / ');
  if(definition.set==='urs-lv' && labIds.includes(definition.lessonId as LabId)) {
    return [1,2,3].map(n=>'P'+n+' '+(labSaved(definition.lessonId as LabId,project,n)?'spremljen':'nedostaje')).join(' · ');
  }
  if(definition.set==='iot'||definition.set==='us') {
    const labels=['Početni pokus','Izmijenjeni pokus'];
    const trials=labels.map((label,i)=>{try{return label+' '+(savedTrial(project,i)?'spremljen':'nedostaje');}catch{return label+' nečitljiv';}});
    trials.push(/^[1-3]$/.test(project.files[responseFile]??'')?'Odgovor zabilježen':'Odgovor nedostaje');
    return trials.join(' · ');
  }
}
export default function SchoolFinish({binding,enabled,api,project,flush,locked}:{
  binding:SchoolBinding;enabled:boolean;api:SchoolApi;project:()=>Project;
  flush:(project:Project)=>Promise<SchoolBinding>;locked:(work:SchoolWorkState)=>void;
}){
  const [show,setShow]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [summary,setSummary]=useState<{work:SchoolWorkState;fingerprint:string;key:string}>();
  const [word,setWord]=useState<File>(),[incomplete,setIncomplete]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null),running=useRef(false),request=useRef<{revision:number;key:string}|undefined>(undefined);
  const active=useRef(true);useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  useEffect(()=>{
    if(!show)return;
    const el=dialog.current!,prior=document.activeElement as HTMLElement;
    if(typeof el.showModal==='function')el.showModal();else el.setAttribute('open','');
    return()=>{if(typeof el.close==='function')el.close();prior?.focus();};
  },[show]);
  async function start(){
    if(running.current)return;running.current=true;setShow(true);setWord(undefined);setIncomplete(false);setBusy(true);setError('');setSummary(undefined);
    try{
      const saved=await flush(project());await api.session(binding.userId);
      const work:SchoolWorkState=await api.request('attempt&id='+binding.attemptId);parseProject(work.snapshot.project);
      if(!active.current)return;
      if(work.attempt.status==='locked'&&work.submission){locked(work);setShow(false);return;}
      if(work.snapshot.revision!==saved.revision||await schoolFingerprint(work.snapshot.project)!==saved.fingerprint
        ||await schoolFingerprint(project())!==saved.fingerprint)throw Error('Rad se promijenio. Pregledaj poslužiteljsku verziju i ponovno otvori završni sažetak.');
      if(request.current?.revision!==saved.revision)request.current={revision:saved.revision,key:crypto.randomUUID()};
      setSummary({work,fingerprint:saved.fingerprint,key:request.current!.key});
    }catch(e){if(active.current)setError((e as Error).message);}
    finally{running.current=false;if(active.current)setBusy(false);}
  }
  async function finish(){
    if(running.current||!summary)return;running.current=true;setBusy(true);setError('');
    try{
      if(await schoolFingerprint(project())!==summary.fingerprint)throw Error('Postoje nove lokalne izmjene. Zatvori sažetak i ponovno odaberi završetak.');
      await api.session(binding.userId);
      const proof=isCollectionTask(summary.work.assignment.task.definition)
        ? word ? {word:await encodeWord(word)} : {needsEvidence:incomplete} : {};
      const work:SchoolWorkState=await api.request('finish-attempt',{...proof,attemptId:binding.attemptId,expectedRevision:summary.work.snapshot.revision,requestKey:summary.key});
      if(!active.current)return;
      if(work.attempt.id!==binding.attemptId||work.attempt.status!=='locked'||!work.submission
        ||work.submission.revision!==summary.work.snapshot.revision||work.submission.contentHash!==summary.work.snapshot.contentHash)throw Error('Potvrda ne odgovara prikazanoj predaji. Ponovi zahtjev za potvrdu.');
      locked(work);setShow(false);
    }catch(e){if(active.current)setError('Završetak još nije potvrđen u ovom pregledniku. '+(e as Error).message+' Ponovi potvrdu ili pregledaj poslužiteljsku verziju.');}
    finally{running.current=false;if(active.current)setBusy(false);}
  }
  const work=summary?.work,g=work?.snapshot.grading;
  const network = work && networkSubmission(work);
  return <>
    <button className="primary" disabled={!enabled||busy} onClick={()=>void start()}>Završi i zaključaj vježbu</button>
    {show&&createPortal(<dialog ref={dialog} className="modal school-finish-modal" aria-labelledby="school-finish-title" onCancel={e=>{e.preventDefault();if(!busy)setShow(false);}}>
      <div className="modal-head"><h2 id="school-finish-title">Završni sažetak predaje</h2></div>
      {busy&&!work&&<p role="status">Spremam posljednje izmjene i čekam potvrdu točne revizije…</p>}
      {work&&<><p><b>{work.student.displayName}</b> · {work.assignment.className} · {work.assignment.task.definition.code} · pokušaj {work.attempt.number??1}</p>
        <p>Zaključavaš reviziju <b>{work.snapshot.revision}</b>, upute v{work.assignment.task.version}, program, sklop i dokaze navedene uz ovu vježbu.</p>
        {network ? <SchoolNetworkEvidence work={work} plan={network}/> : isCollectionTask(work.assignment.task.definition) && <p><b>Sadržaj spremljene revizije.</b> {evidenceSummary(work)}</p>}
        {isCollectionTask(work.assignment.task.definition)&&<fieldset disabled={busy}><legend>Word s dokazima</legend>
          <label>Popunjeni učenički Word (.docx, do 12 MiB)<input type="file" accept=".docx" onChange={e=>{setWord(e.target.files?.[0]);setIncomplete(false)}}/></label>
          <p role="status">{word?'Word priložen · '+word.name:incomplete?'Word · predaja za dopunu':'Word još nije priložen.'}</p>
          <label><input type="checkbox" checked={incomplete} disabled={!!word} onChange={e=>setIncomplete(e.target.checked)}/>Predajem bez Worda i trebam dopunu.</label>
          <p>Prije predaje pregledaj slike i ispise u Wordu te ukloni mrežne zaporke i pristupne ključeve. Nastavnik pregledava dokaze uz ovu reviziju.</p></fieldset>}
        <GradingReport grading={g}/>
        {g?.report?.criteria?.some((c:any)=>c.points<c.maxPoints)&&<div><h3>Neostvareni kriteriji</h3><ul>{g.report.criteria.filter((c:any)=>c.points<c.maxPoints).map((c:any)=><li key={c.id}>{c.description} · {c.points} / {c.maxPoints}</li>)}</ul></div>}
        {g?.points==null&&<p>Za ovu reviziju još nema potvrđenih bodova. Završetak čuva sadržaj odmah; podržana provjera može završiti naknadno.</p>}
        <p>Možeš završiti i bez svih bodova. Nakon potvrde rad pregledavaš, a novu doradu dopušta nastavnik.</p>
      </>}
      {error&&<p role="alert">{error}</p>}
      <div className="dialog-actions"><button disabled={busy} onClick={()=>setShow(false)}>Vrati se na rad</button>
        {work&&<button className="primary" disabled={busy||(isCollectionTask(work.assignment.task.definition)&&!word&&!incomplete)} onClick={()=>void finish()}>{busy?'Čekam potvrdu…':'Potvrdi i zaključaj ovu reviziju'}</button>}
        {!work&&!busy&&<button onClick={()=>void start()}>Ponovi spremanje i sažetak</button>}
      </div>
    </dialog>,document.body)}
  </>;
}
