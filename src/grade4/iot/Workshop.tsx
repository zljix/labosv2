import {LightingHandover} from './LightingHandover';
import {isEmbeddedTrial,embeddedTrial} from './embeddedTrials';
import {Trace} from './TrialTrace';
import {HandoverPanel} from './HandoverPanel';
import {Instruments} from './Instruments';
import {inputDescription} from './inputs';
import {runShared} from './shared';
import {useState} from 'react';
import {Scene,InstrumentView,useLessonScene} from '../context/Scene';
import type {Draft} from '../drafts';
import {criteriaFor} from '../rubrics.js';
import {definitions,workshopLesson,type WorkshopId,type Slot,type Row,type RowView} from './definitions';
import {emptyWork,titles,slots,seedFor,assessWork,type Replay,type WorkshopWork} from './work';

const browserReplay:Replay=async(id,source,seed)=>{
  if(isEmbeddedTrial(id))return embeddedTrial(id,source,seed);
  if(id.startsWith('Z'))return runShared(id,source,seed);
  const [{inSandbox},{default:worker}]=await Promise.all([import('../sandbox'),import('virtual:labos-grade4-runtime')]);
  return inSandbox<Row[]>(worker,{workshop:id,source,seed},28000);
};

export function Workshop({id,d,change,disabled,run}:{id:WorkshopId;d:Draft;change:(p:Partial<Draft>)=>void;disabled:boolean;run:(task:()=>Promise<void>)=>void}) {
  const cfg=definitions[id],lesson=workshopLesson(id),w=d.iotWork??emptyWork(id);
  const [view,setView]=useState<Slot>('A'),[position,setPosition]=useState(0),[demo,setDemo]=useState<RowView[]>();
  const target=useLessonScene();
  const update=(patch:Partial<WorkshopWork>)=>change({iotWork:{...w,...patch},checks:[]});
  const rows=w.captures[view]?.rows??[], selected=rows[Math.min(position,rows.length-1)];
  function record(slot:Slot){
    run(async()=>{
      const values=await browserReplay(id,w.source,seedFor(d.path,slot));
      const capture={source:w.source,rows:values.map(({label,input,value})=>({label,input,value}))};
      const captures={...w.captures,[slot]:capture};
      if(slot==='A'){delete captures.B;delete captures.N;}
      if(slot==='B')delete captures.N;
      update({captures,selected:null,pairA:'',pairB:''});setView(slot);setPosition(0);
    });
  }
  const score=()=>run(async()=>{
    const pass=await assessWork(id,d.path,w,browserReplay);
    change({checks:criteriaFor(id).map((c,i)=>({label:c.description+' · '+(pass[i]?c.maxPoints:0)+'/'+c.maxPoints,
      pass:pass[i],expected:c.description,actual:pass[i]?'Potvrđeno ponovnim izvođenjem.':'Pregledaj predviđanje, postavku i označeni rezultat.'}))});
  });
  return <>
    {target && <Scene target={target}><p>{lesson.scene}</p><p><strong>Početni uvjeti</strong> · {inputDescription[id]}</p>
      {!disabled&&<Instruments id={id} rule={w.source}/>}
      <button disabled={disabled} onClick={()=>run(async()=>{setDemo(await browserReplay(id,cfg.initial,3));setPosition(0);})}>Isprobaj ogledni slučaj u prizoru</button>
      {demo && <div><label>Korak oglednog slučaja<select value={Math.min(position,demo.length-1)} onChange={e=>setPosition(+e.target.value)}>
        {demo.map((r,i)=><option key={i} value={i}>{i+1} · {r.label}</option>)}</select></label>
        <p>{demo[Math.min(position,demo.length-1)].input} → {demo[Math.min(position,demo.length-1)].value}</p></div>}
      {selected && <InstrumentView kind={id.startsWith('I')?'storage':id==='Z1.5'?'lamp':'signal'} text={selected.label} detail={selected.input+' → '+selected.value}/>}
      {rows.length>1 && <label>Korak u prizoru · {position+1} / {rows.length}<input type="range" min="0" max={rows.length-1} value={position} onChange={e=>setPosition(+e.target.value)}/></label>}
    </Scene>}
    <section className="g4-panel"><h2 id="g4-pokus" tabIndex={-1}>Radionica · {id}</h2>
      <p>0–10 min · Upoznaj prizor i predvidi ishod. 10–25 min · Istraži riješeni primjer. 25–45 min · Izvedi A i spremi prvi trag. 45–75 min · Promijeni jedno pravilo i izvedi B. 75–90 min · Provjeri novi slučaj i predaj zaključak.</p>
      {id.startsWith('I')&&<p>U knjizi C# i EF Core mapiraju objekt na redak. Ovdje TypeScript i TypeORM izvode isti postupak nad lokalnom bazom SQLite. Svako ponovno čitanje otvara spremljenu bazu.</p>}
      {id==='I4.3'&&<details><summary>Što će migracija promijeniti u kopiji?</summary>
        <p>Na objekt Uredaj dodajemo svojstvo zona. TypeORM u tablicu uredaji dodaje stupac s početnom vrijednošću za postojeće retke. U pokusu A primijeni tu promjenu i provjeri stupce, ID-eve i veze u tragu. U B dodaj popunjavanje iz karte.</p>
        <pre className="g4-code">{'zona!: string;\n\nzona: { type: String, default: "nepoznato" }'}</pre></details>}
      <details><summary>Riješeni primjer</summary><p>{cfg.example}</p>
        <button disabled={disabled} onClick={()=>run(async()=>setDemo(await browserReplay(id,cfg.initial,3)))}>Pokreni primjer s drugim ulazom</button>
        {demo&&<Trace rows={demo}/>}</details>
      <label>{cfg.question} Predviđanje za A
        <input disabled={disabled||!!w.captures.A} maxLength={300} value={w.prediction} onChange={e=>update({prediction:e.target.value})}/></label>
      <p>{cfg.hint}</p>
      {cfg.choices?<label>Pravilo pokusa<select disabled={disabled} value={w.source} onChange={e=>update({source:e.target.value})}>{cfg.choices.map(v=><option key={v}>{v}</option>)}</select></label>:
        <label>Moj program · TypeScript<textarea className="g4-code" spellCheck={false} rows={7} maxLength={12000} disabled={disabled} value={w.source} onChange={e=>update({source:e.target.value})}/></label>}
      <div className="g4-actions">
        <button disabled={disabled||!w.prediction.trim()||w.source!==cfg.initial||!!w.captures.A} onClick={()=>record('A')}>Izvedi i spremi A</button>
        <button disabled={disabled||!w.captures.A||w.source.trim()===cfg.initial.trim()} onClick={()=>record('B')}>Ponovi iste ulaze i spremi B</button>
        <button disabled={disabled||!w.captures.B||w.source!==w.captures.B.source} onClick={()=>record('N')}>Pokreni neovisnu provjeru</button>
      </div>
    </section>
    {id==='U9.6' && <LightingHandover rule={w.source} disabled={disabled}/>}
    {id==='I14.3' && <HandoverPanel source={w.source} disabled={disabled} run={run}/>}
    <section className="g4-panel"><h2 id="g4-rezultat" tabIndex={-1}>Trag i usporedba</h2>
      <label>Prikaži trag<select value={view} onChange={e=>{setView(e.target.value as Slot);setPosition(0);}}>{slots.map(s=><option value={s} key={s}>{titles[s]}</option>)}</select></label>
      {rows.length?<Trace rows={rows}/>:<p>Ovdje će se pojaviti rezultat odabranog pokusa.</p>}
      {w.captures.A&&w.captures.B&&<>
        <p>Usporedi prvi redak obaju tragova. {cfg.question}</p>
        <div className="g4-fields">{(['pairA','pairB'] as const).map((key,i)=><label key={key}>Očitano u pokusu {i?'B':'A'}<input value={w[key]} maxLength={300} disabled={disabled} onChange={e=>update({[key]:e.target.value})}/></label>)}</div>
        <label>Prvi različiti redak iza sažetka (ako ga nema, odaberi sažetak)<select value={w.selected??''} disabled={disabled} onChange={e=>update({selected:e.target.value===''?null:Number(e.target.value)})}><option value="">Odaberi redak</option>
          {w.captures.A.rows.map((r,i)=><option value={i} key={i}>{i+1} · {r.label}</option>)}</select></label>
      </>}
      <details><summary>Kriteriji za 10 bodova</summary><ul>{criteriaFor(id).map(c=><li key={c.id}>{id === 'Z2.5' && c.id === 'ishod-1' && !w.captures.A ? 'Točno trajanje prekoračenja u početnom nizu.' : c.description} · {c.maxPoints} b.</li>)}</ul></details>
      {d.checks.length>0&&<p role="status">Samoprovjera · {d.checks.reduce((sum,c,i)=>sum+(c.pass?criteriaFor(id)[i].maxPoints:0),0)}/10 bodova</p>}
      <button disabled={disabled} onClick={score}>Provjeri rad prema rubrici</button>
    </section></>;
}
