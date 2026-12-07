import { useEffect, useMemo, useRef, useState } from 'react';
import { useOffline } from '../platform/offline';
import { download } from '../project/archive';
import { PlcContext } from '../grade4/context/PlcScene';
import { course, diagnostics } from './legacy/r4/course';
import { starterProgram } from './legacy/r4/exercises';
import { compile } from './legacy/r4/program';
import { BlockEditor, LadderEditor } from './Diagrams';
import PanelDrawingR5, { isR5Momentary, r5Momentary, r5PressEvents, type R5Switch, type R5Momentary, type R5Press } from './PanelDrawingR5';
import Ktp700 from './Ktp700';
import { initialR5Controls, r5Addresses, type R5Controls } from './profiles/r5';
import { initialR5Scan, replayR5, stepR5, traceR5, type R5Event, type R5Scan } from './profiles/runtime-r5';
import { r5ReferenceProgram, r5ReferenceWires } from './profiles/packing-r5';
import { gradeR5, r5Scenarios } from './profiles/grade-r5';
import { parseR5Project, readVersionedPlcProject, r5ExerciseIds, type R5ExerciseId, type R5Project } from './adapters/versioned-project';
import { captureR5Experiment, experimentTrace, firstR5Difference } from './adapters/experiments-r5';
import { readStandaloneR5 } from './adapters/standalone-r5';
import './plc.css';

const lessons:Record<R5ExerciseId,{A:string;B:string;extra:string}>={
  PLC01:{A:'Pritisni, zadrži i otpusti START. Očitaj I1, Q1 i H1.',B:'Isključi S0, prekini povrat H1 i ponovi isti niz.',extra:'Vrati povrat i provjeri drugi pritisak.'},
  PLC02:{A:'Pokreni, otpusti START i zaustavi. Prati samodržanje.',B:'Drži START, pritisni i otpusti STOP. Provjeri da nema ponovnog starta.',extra:'Odvojeno provjeri pogrešnu adresu START-a i otvoren povrat H1.'},
  PLC03:{A:'Ispitaj sva četiri para S1/S2 uz AND, OR i NOT.',B:'Promijeni samo OR u AND i ponovi iste ulaze.',extra:'Na ispravnom programu odspoji povrat H2.'},
  PLC04:{A:'Uz TON 3000 ms i TOF 2000 ms zadrži S1 najmanje četiri sekunde.',B:'Ponovi s kratkim pritiskom; zatim ispitaj TON 1500 ms.',extra:'Ispitaj ponovno uključivanje za vrijeme odgode TOF-a.'},
  PLC05:{A:'Ispitaj tri odvojena pritiska S1 i RESET na S2.',B:'Usporedi jedan dugi pritisak i tri kratka pritiska.',extra:'Promijeni PV na 4 i provjeri prekid reseta.'},
  PLC10:{A:'Nakon potvrde kutije 2 s pokreni i izbroji tri komada.',B:'Zaustavi nakon drugog komada, zadrži B1 i nastavi novim START-om.',extra:'Ispitaj gubitak kutije, ACK, RESET i ručni JOG.'},
};
type Row=ReturnType<typeof traceR5>;
interface Session{project:R5Project;controls:R5Controls;scan:R5Scan;trace:Row[]}
function released(c:R5Controls):R5Controls{
  const result={...c};for(const k of r5Momentary)delete result[k];return result;
}
function createProject(exercise:R5ExerciseId,language:R5Project['language'],example=false):R5Project{
  const program=example||exercise==='PLC10'?r5ReferenceProgram(exercise):starterProgram(exercise);
  let wires=example?r5ReferenceWires(exercise):[];
  if(!example&&exercise==='PLC10'){
    const decisions=new Set(['M6','Q1','Q2']);
    for(const r of program.lad)if(r.action==='OUT'&&decisions.has(r.target))r.groups=[];
    for(const b of program.fbd)if(b.kind==='OUT'&&decisions.has(b.tag))b.inputs=[null];
    wires=r5ReferenceWires(exercise).filter(([a])=>!/^Q[1-4]\.2$/.test(a));
  }
  return {format:'labos-plc-panel',version:2,model:'PLC-700-R5',rubric:2,engineVersion:'2.0.0',scanMs:100,
    exercise,language,program,wires,prediction:{output:'',lamp:'',terminal:''},events:[]};
}
function restore(p:R5Project):Session{
  if(!p.events.length)return {project:p,controls:initialR5Controls(),scan:initialR5Scan(),trace:[]};
  const r=replayR5(compile(p.program,p.language),p.wires,p.events);
  return {project:p,...r,controls:released(p.events.at(-1)!.controls)};
}
const draftKey=(id:R5ExerciseId)=>'labos-plc-r5-preview:'+location.pathname.replace(/index\.html$/,'')+'/'+id;
function readDraft(id:R5ExerciseId,language:R5Project['language']):Session{
  try{const raw=localStorage.getItem(draftKey(id));if(raw){const p=readVersionedPlcProject(raw);
    if(p.model==='PLC-700-R5'&&p.exercise===id)return restore(p);}}
  catch{/* preview always retains a JSON import/export fallback */}
  return restore(createProject(id,language));
}
function traceTable(rows:Row[]){
  return <div className="plc-r5-table-wrap"><table className="plc-table"><thead><tr>{['Ciklus','ms','I1–I8','Q1–Q4','H1/H2/H3/BZ','CV','AI0','AI1','F3'].map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.map(r=><tr key={r.cycle}><td>{r.cycle}</td><td>{r.ms}</td><td>{Array.from({length:8},(_,i)=>Number(!!r.inputs['I'+(i+1)])).join('')}</td>
      <td>{Array.from({length:4},(_,i)=>Number(!!r.outputs['Q'+(i+1)])).join('')}</td><td>{['H1','H2','H3','BZ'].map(k=>Number(!!r.loads[k])).join('')}</td>
      <td>{r.count}</td><td>{r.analog.AI0}</td><td>{r.analog.AI1}</td><td>{r.protectionTripped?'isključena':'spremna'}</td></tr>)}</tbody></table></div>;
}
export default function R5Preview({initial,language}:{initial:R5ExerciseId;language:R5Project['language']}){
  useOffline();
  const [session,setSession]=useState(()=>readDraft(initial,language)),latest=useRef(session);
  const [running,setRunning]=useState(false),runningRef=useRef(false);
  const [notice,setNotice]=useState('Razvojni pregled: nije školska predaja.'),[hmi,setHmi]=useState(false);
  const [result,setResult]=useState<ReturnType<typeof gradeR5>>();
  const [tab,setTab]=useState<'panel'|'program'|'dokazi'>('panel');
  const pending=useRef<R5Controls[]>([]),held=useRef(new Map<R5Momentary,Set<string>>());
  const hmiRef=useRef<HTMLDivElement>(null);
  const p=session.project,lesson=course.find(x=>x.id===p.exercise)!,question=diagnostics[p.exercise];
  function commit(s:Session){latest.current=s;setSession(s);}
  function stop(){
    runningRef.current=false;setRunning(false);pending.current=[];held.current.clear();
    const s=latest.current;commit({...s,controls:released(s.controls)});
  }
  function changeControl(key:R5Switch,value:boolean){
    const s=latest.current;if(!!s.controls[key]===value)return;
    const controls={...s.controls,[key]:value};
    commit({...s,controls});
    if(runningRef.current){
      if(pending.current.length<200)pending.current.push(controls);
      else {stop();setNotice('Previše brzih promjena; simulacija je pauzirana.');}
    }
  }
  const press:R5Press=(key,source,down)=>{
    let sources=held.current.get(key);if(!sources){sources=new Set();held.current.set(key,sources);}
    if(down)sources.add(source);else sources.delete(source);
    changeControl(key,sources.size>0);
  };
  function toggle(key:R5Switch){changeControl(key,!latest.current.controls[key]);}
  function setAnalog(key:'p1'|'p2',value:number){
    const s=latest.current,controls={...s.controls,[key]:Math.round(value*10)/10};commit({...s,controls});
    // Analog slider movements are sampled at the next cycle, not queued at pointer frequency.
  }
  function tick(resetProtection=false){
    try{
      const s=latest.current;
      if(s.scan.index>=3600||s.project.events.length>=2400){stop();setNotice('Dosegnuta je granica traga. Spremi pokus i započni novi.');return;}
      const code=compile(s.project.program,s.project.language),controls=pending.current.shift()??s.controls;
      const scan=stepR5(s.scan,code,s.project.wires,controls,resetProtection);
      const event:R5Event={controls:{...controls},cycles:1,...(resetProtection&&{resetProtection:true})};
      const events=s.project.events,previous=events.at(-1);
      const equal=previous&&!previous.resetProtection&&!resetProtection&&JSON.stringify(previous.controls)===JSON.stringify(controls);
      const nextEvents=equal?[...events.slice(0,-1),{controls:previous.controls,cycles:previous.cycles+1}]:[...events,event];
      commit({...s,scan,trace:[...s.trace,traceR5(scan)],project:{...s.project,events:nextEvents}});
      setResult(undefined);
    }catch(e){stop();setNotice((e as Error).message);}
  }
  const tickRef=useRef(tick);tickRef.current=tick;
  useEffect(()=>{
    if(!running)return;
    const timer=window.setInterval(()=>tickRef.current(),100);
    return ()=>window.clearInterval(timer);
  },[running]);
  useEffect(()=>{
    const release=()=>{held.current.clear();const s=latest.current;
      const controls=released(s.controls);commit({...s,controls});
      if(runningRef.current)pending.current.push(controls);};
    const visibility=()=>{if(document.hidden)release();};
    window.addEventListener('blur',release);document.addEventListener('visibilitychange',visibility);
    return ()=>{window.removeEventListener('blur',release);document.removeEventListener('visibilitychange',visibility);};
  },[]);
  function start(){
    try{compile(latest.current.project.program,latest.current.project.language);pending.current=[];
      runningRef.current=true;setRunning(true);setNotice('Simulacija radi; virtualni ciklus 100 ms.');}
    catch(e){setNotice((e as Error).message);}
  }
  function edit(patch:Partial<R5Project>){
    try{const old=latest.current.project,next=parseR5Project({...old,...patch,events:[],series:undefined});
      stop();commit(restore(next));setResult(undefined);setNotice('Program ili spoj promijenjen; započni novi trag. Snimke A/B su očuvane.');}
    catch(e){setNotice((e as Error).message);}
  }
  function load(p:R5Project){stop();commit(restore(p));setResult(undefined);setNotice('R5 projekt učitan.');}
  function answer(patch:Partial<R5Project['prediction']>){
    const s=latest.current;commit({...s,project:{...s.project,prediction:{...s.project.prediction,...patch}}});setResult(undefined);
  }
  function capture(key:'A'|'B'){
    try{stop();const s=latest.current;commit({...s,project:captureR5Experiment(s.project,key)});setNotice('Pokus '+key+' spremljen u projekt.');}
    catch(e){setNotice((e as Error).message);}
  }
  function save(exportFile=false){
    try{const s=latest.current,p=parseR5Project(s.project),json=JSON.stringify(p);
      if(new TextEncoder().encode(json).length>512*1024)throw Error('Projekt prelazi 512 KiB.');
      if(exportFile)download(p.exercise+'-R5-'+p.language+'.json',json,'application/json');
      else localStorage.setItem(draftKey(p.exercise),json);
      setNotice(exportFile?'R5 JSON izvezen.':'R5 nacrt spremljen lokalno, odvojeno od R4.');
    }catch(e){setNotice((e as Error).message);}
  }
  function selectedHmi(){setHmi(true);requestAnimationFrame(()=>hmiRef.current?.scrollIntoView({block:'nearest'}));}
  const a=useMemo(()=>p.experiments?.A?experimentTrace(p.experiments.A):undefined,[p.experiments?.A]);
  const b=useMemo(()=>p.experiments?.B?experimentTrace(p.experiments.B):undefined,[p.experiments?.B]);
  const difference=useMemo(()=>a&&b?firstR5Difference(a,b):undefined,[a,b]);
  const controls=session.controls,scan=session.scan;
  return <main className="plc-app plc-r5-preview">
    <h1>PLC-700 R5 · razvojni pregled</h1>
    <p className="plc-r5-status">Tehnički pregled, bez školske predaje. Stari R4 projekti ostaju nepromijenjeni. CPU 1214C AC/DC/RLY · KTP700 Basic PN · 100 ms.</p>
    <div className="plc-actions">
      <label>Dvosat<select value={p.exercise} onChange={e=>{stop();commit(readDraft(e.target.value as R5ExerciseId,p.language));setResult(undefined);}}>
        {r5ExerciseIds.map(id=><option key={id} value={id}>{id} · {course.find(x=>x.id===id)!.title}</option>)}</select></label>
      <label>Jezik<select value={p.language} onChange={e=>edit({language:e.target.value as R5Project['language']})}><option>LAD</option><option>FBD</option></select></label>
      <button onClick={()=>load(createProject(p.exercise,p.language))}>Novi rad</button>
      <button onClick={()=>load(createProject(p.exercise,p.language,true))}>Učitaj ogledni spoj i program</button>
      <button onClick={()=>save()}>Spremi lokalno</button><button onClick={()=>save(true)}>Izvezi JSON</button>
      <label>Uvoz R5 / PLC700-program<input type="file" accept=".json,application/json" onChange={async e=>{
        const file=e.target.files?.[0];e.target.value='';if(!file)return;
        try{if(file.size>512*1024)throw Error('Najveća veličina projekta je 512 KiB.');
          const text=await file.text(),raw=JSON.parse(text);
          if(raw.format==='PLC700-program')load(readStandaloneR5(text,latest.current.project.exercise));
          else {const p=readVersionedPlcProject(text);if(p.model!=='PLC-700-R5')throw Error('Stari R4 projekt otvori u R4 panelu.');load(p);}
        }catch(e){setNotice((e as Error).message);}
      }}/></label>
    </div>
    <p role="status">{notice}</p>
    <section className="plc-r5-card"><h2>{p.exercise} · {lesson.title} · 90 min</h2>
      <p>{lesson.goal}</p><p><strong>A:</strong> {lessons[p.exercise].A}</p><p><strong>B:</strong> {lessons[p.exercise].B}</p>
      <p><strong>Provjera:</strong> {lessons[p.exercise].extra}</p>
      <p>10 min predviđanje · 20 min spoj/program · 25 min A · 20 min B · 10 min dijagnostika · 5 min spremanje.</p>
    </section>
    <div className="plc-actions" id="plc-pokus">
      <button aria-pressed={controls.main} onClick={()=>toggle('main')}>Glavno napajanje · {controls.main?'I':'0'}</button>
      <button aria-pressed={controls.s0} onClick={()=>toggle('s0')}>S0 · {controls.s0?'I':'0'}</button>
      <button onClick={()=>running?stop():start()}>{running?'Pauziraj':'Pokreni'}</button>
      <button disabled={running} onClick={()=>tick()}>Jedan ciklus · 100 ms</button>
      <button disabled={running||controls.s0||!scan.circuit.protectionTripped} onClick={()=>tick(true)}>Poništi zaštitu F3</button>
      <button onClick={()=>{stop();const s=latest.current;commit(restore({...s.project,events:[]}));}}>Novi trag</button>
      <span>Ciklus {scan.index} · {scan.time} ms</span>
    </div>
    <div className="plc-actions">{(['START','STOP','S1','S2','SW1','SW2','LS','B1'] as const).map(key=><button key={key}
      aria-pressed={!!controls[key]} {...(running&&isR5Momentary(key)?r5PressEvents(key,'toolbar',press):{onClick:()=>toggle(key)})}>{key} · {Number(!!controls[key])}</button>)}</div>
    <p className="plc-hint">U pauzi tipke zadržavaju odabranu razinu; jedan ciklus je uzorkuje. U radu su START, STOP, S1, S2 i LS momentarne tipke.</p>
    <div className="plc-actions">{(['panel','program','dokazi'] as const).map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t==='panel'?'Panel':t==='program'?'LAD / FBD':'Pokusi i dokazi'}</button>)}</div>
    {tab==='panel'&&<div className="plc-r5-layout">
      <section className="plc-r5-card"><h2>Prednja ploča</h2>
        <PanelDrawingR5 wires={p.wires} controls={controls} scan={scan} running={running} toggle={toggle} press={press}
          setAnalog={setAnalog} change={wires=>edit({wires})} notice={setNotice} enlarge={selectedHmi}/>
      </section>
      <section className="plc-r5-card">
        <PlcContext id={p.exercise} power={scan.circuit.branchPowered} loads={scan.circuit.electrical.loads}
          inputs={scan.sampled} outputs={scan.image.bits} count={scan.image.count} ms={scan.time}/>
        <button onClick={()=>setHmi(!hmi)}>{hmi?'Sakrij KTP700':'Povećaj KTP700'}</button>
        {hmi&&<div ref={hmiRef}><Ktp700 controls={controls} scan={scan} running={running} press={press} toggle={toggle} packing={p.exercise==='PLC10'}/></div>}
        <p>Radna grana: {scan.circuit.branchPowered?'24 V':'0 V'} · F3 {scan.circuit.protectionTripped?'isključena':'spremna'}</p>
        <p>{scan.circuit.electrical.fault}</p>
      </section>
    </div>}
    {tab==='program'&&<section className="plc-r5-card"><h2>Program · {p.language}</h2>
      <p>Oznake I1–I8 i Q1–Q4 u uređivaču odgovaraju Siemensovim adresama iz tablice. F1/F2 u PLC10 su interne HMI naredbe ACK/RESET, ne fizički ulazi.</p>
      <div className="plc-actions">{Object.entries(r5Addresses).map(([k,v])=><span key={k}>{k}: {v}</span>)}</div>
      {p.language==='LAD'?<LadderEditor value={p.program.lad} values={scan.image.values} change={lad=>edit({program:{...p.program,lad}})}/>:<BlockEditor value={p.program.fbd} values={scan.image.values} change={fbd=>edit({program:{...p.program,fbd}})}/>}
      <p>Analogni brojevi dostupni su za očitanje; analogno programiranje i TP nisu dio ove razvojne etape.</p>
    </section>}
    {tab==='dokazi'&&<section className="plc-r5-card"><h2>Tragovi i vrednovanje</h2>
      <div className="plc-actions"><button onClick={()=>capture('A')}>Spremi A ({a?.length??0})</button><button onClick={()=>capture('B')}>Spremi B ({b?.length??0})</button>
        <button onClick={()=>{try{setResult(gradeR5(latest.current.project));}catch(e){setNotice((e as Error).message);}}}>Provjeri · 10 bodova</button></div>
      <h3>Trenutačni trag</h3>{traceTable(session.trace.slice(-200))}
      {a&&b&&<><h3>Usporedba A/B</h3><p>{difference?'Prvi različiti redak: '+(difference.index+1)+' · '+difference.ms+' ms.':'Tragovi su jednaki.'}</p>
        {difference&&<div className="plc-r5-layout"><div><strong>A</strong>{traceTable(difference.a?[difference.a]:[])}</div><div><strong>B</strong>{traceTable(difference.b?[difference.b]:[])}</div></div>}</>}
      <h3>Dijagnostika</h3><p>{question.task}</p>
      <div className="plc-actions"><label>{question.output}<select value={p.prediction.output} onChange={e=>answer({output:e.target.value as R5Project['prediction']['output']})}><option value="">Odaberi</option><option>0</option><option>1</option></select></label>
        <label>{question.load}<select value={p.prediction.lamp} onChange={e=>answer({lamp:e.target.value as R5Project['prediction']['lamp']})}><option value="">Odaberi</option><option>0</option><option>1</option></select></label>
        <label>Prekinuta priključnica<select value={p.prediction.terminal} onChange={e=>answer({terminal:e.target.value})}><option value="">Odaberi</option>{question.options.map(x=><option key={x}>{x}</option>)}</select></label></div>
      {result&&<><h3>{result.score}/10 bodova · razvojna rubrika</h3><ol>{result.points.map((x,i)=><li key={i}>{x.passed?'✓':'✗'} {x.label} · {x.detail}</li>)}</ol></>}
      <details><summary>Referentni scenariji za razvojni pregled</summary><ol>{r5Scenarios(p.exercise).map(x=><li key={x.name}>{x.name}</li>)}</ol></details>
    </section>}
  </main>;
}
