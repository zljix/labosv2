import {Guide} from '../dvosati/LessonGuide';
import LessonSteps from './LessonSteps';
import FinishGuidance from './FinishGuidance';
import {readSchoolBinding} from '../platform/schoolSync';
import IdentityInput from '../platform/IdentityInput';
import {STUDENT_NAME_LIMIT,CLASS_NAME_LIMIT} from '../project/identity';
import {appAsset} from '../platform/assets';
import { useEffect, useState } from 'react';
import type { Project } from '../project/model';
import { getLesson, lessons, readWork, type LessonWork } from './catalog';
import { readResult, sourceHash } from './verify';
import './lessons.css';
import {ProjectCatalog, type ProjectActions} from './ProjectCatalog';
import type {UrsTarget} from './ursCatalog';

import {UrsLabCatalog} from './UrsLabPanel';
import type {LabId} from './ursLab';
import type {PracticeKey} from './collectionSimulation';
import type {ExerciseId} from './collectionPlans';
import type {Edition,RunnableId} from './IotUsPilot';
import {IotUsCatalog, tracks, type Collection, type Track} from './IotUsCatalog';

interface CatalogProps extends ProjectActions {
  busy:boolean; initialTarget:UrsTarget; initialLab?:LabId; initialCollection?:Collection;
  initialExercise?:ExerciseId; activeLesson?:PracticeKey; initialEdition?:Edition; openPilot:(track:Track,exercise:RunnableId)=>void;
}
export function LessonCatalog({open,busy,openUrs,openStandalone,initialTarget,initialCollection,initialExercise,activeLesson,initialEdition,simulate,openPilot,openLab,openPlc,openGrade4,initialLab}:CatalogProps) {
  const [materials,setMaterials] = useState<PracticeKey>();
  const [collection,showCollection]=useState<Collection>(() => {
    if(initialCollection)return initialCollection;
    try {const saved=localStorage.getItem('labos.katalog.zbirka');if(saved==='iot'||saved==='us'||saved==='intro'||saved==='urs-lv')return saved;}catch{}
    return 'urs';
  });
  function setCollection(next:Collection, selectedMaterials?:PracticeKey) {
    setMaterials(selectedMaterials);
    showCollection(next);
    try{localStorage.setItem('labos.katalog.zbirka',next)}catch{}
  }
  return <div className="lesson-catalog">
    <div className="lesson-inline-actions" role="group" aria-label="Katalozi projekata i vježbi">
      <button aria-pressed={collection==='urs'} onClick={()=>setCollection('urs')}>Zbirka</button>
      <button aria-pressed={collection==='urs-lv'} onClick={()=>setCollection('urs-lv')}>URS</button>
      {(['iot','us'] as const).map(track=><button key={track} aria-pressed={collection===track} onClick={()=>setCollection(track)}>{tracks[track]}</button>)}
      <button aria-pressed={collection==='intro'} onClick={()=>setCollection('intro')}>Početnih pet vježbi · V1–5</button>
    </div>
    {collection==='urs-lv' ? <UrsLabCatalog initial={initialLab} open={openLab} busy={busy}/>
      : collection==='iot'||collection==='us' ? <IotUsCatalog key={collection} track={collection} busy={busy} open={openPilot}
        simulate={simulate} activeLesson={!materials && initialCollection===collection ? activeLesson : undefined}
        initialEdition={materials?.track===collection?materials.edition:initialCollection===collection?initialEdition:undefined}
        initialExercise={materials?.track===collection?materials.exercise:initialCollection===collection?initialExercise:undefined}/>
      : collection==='urs' ? <ProjectCatalog busy={busy} initialTarget={initialTarget} open={open} openUrs={openUrs}
        openLab={openLab} openPlc={openPlc} openGrade4={openGrade4} openStandalone={openStandalone} simulate={simulate}
        courseMaterials={key=>setCollection(key.track,key)}/> : <>
    <p>Pet koraka od izlaza do regulatora. Svaka vježba otvara novi lokalni projekt s uputama i početnim kodom.</p>
    <div className="lesson-cards">{lessons.map(l=><button className="lesson-card" key={l.id} onClick={()=>open(l.id)} disabled={busy}>
      <span className="lesson-number">{String(l.number).padStart(2,'0')}</span><span><strong>{l.title}</strong><small>{l.goal}</small><em>UV{l.number} · {l.minutes} · upute, zadatak i provjera</em></span><span aria-hidden="true">›</span>
    </button>)}</div>
    <details className="teacher-reference"><summary>Nastavnički uzorci i priprema pilota</summary><p>Uzorci otvaraju zaseban riješeni projekt za pripremu nastave. Učenički projekt ostaje sačuvan. Riješeni uzorci javno su dostupni za vježbanje. Funkcionalni prolaz preuzetog rješenja ne potvrđuje samostalnost ni razumijevanje. Pri samostalnoj provjeri nastavnik traži dodatno obrazloženje ili demonstraciju.</p><div className="lesson-inline-actions">{lessons.map(l=><button key={l.id} disabled={busy} onClick={()=>open(l.id,true)}>V{l.number} · uzorak</button>)}</div><a href={appAsset('pilot.html')} target="_blank" rel="noreferrer">Otvori obrazac za stvarni pilot ↗</a></details></>}
  </div>;
}
interface Props {
  project:Project; change:(work:LessonWork)=>void; busy:boolean; progress:string;
  run:()=>void; cancel:()=>void; submit:()=>void; circuit:()=>void; catalog:()=>void;
  teacher:boolean; toggleTeacher:()=>void; importReview:()=>void;
}
export default function LessonPanel({project:p,change,busy,progress,run,cancel,submit,circuit,catalog,teacher,toggleTeacher,importReview}:Props) {
  const work=readWork(p),l=work&&getLesson(work.lessonId),r=readResult(p);
  const [fresh,setFresh]=useState(false),[studentValid,setStudentValid]=useState(true),[groupValid,setGroupValid]=useState(true);
  useEffect(()=>{let active=true;setFresh(false);if(r)void sourceHash(p).then(h=>{if(active)setFresh(h===r.sourceHash);}).catch(()=>{});return()=>{active=false;};},[p]);
  if(!work||!l)return <div className="lesson-empty"><span className="lesson-kicker">UČENJE KROZ POKUS</span><h2>Odaberi nastavnu vježbu.</h2><p>Upute uvode svaki novi pojam prije primjene. U Zbirci možeš odabrati projekt po temi i pločici. Za laboratorijske vježbe s tri podzadatka izmjene koda odaberi URS.</p><button className="primary" onClick={catalog}>Otvori katalog vježbi</button>{teacher&&<button onClick={importReview}>Uvezi predaju za pregled</button>}{p.files['vjezba.json']&&<p role="alert">Podaci vježbe nisu podržani ili su neispravni. Kôd i sklop možeš pregledati u Sastavljanju.</p>}</div>;
  const passed=r?.checks.filter(c=>c.passed).length??0;
  return <article className="lesson-content" aria-label={`Vježba ${l.number}: ${l.title}`}>
    {l.id==='led-time'&&<Guide id="UV1"/>}
    <div className="lesson-title"><div><span className="lesson-kicker">VJEŽBA {l.number} / 5 · {l.minutes}</span><h2>{l.title}</h2></div><button onClick={catalog}>Sve vježbe</button></div>
    <p className="lesson-goal">{l.goal}</p>
    <LessonSteps steps={["Priprema", "Primjer", "Zadatak", "Provjera", "Odgovori", "Završetak"]}/>
    <div className="lesson-mode">{teacher&&<button onClick={toggleTeacher}>Vrati učenički prikaz</button>}{teacher&&<button onClick={importReview}>Uvezi predaju</button>}</div>
    {teacher&&<section className="teacher-note"><h3>Pregled učeničkog paketa</h3><p><b>{work.student||'Ime nije upisano'}</b> · {work.group||'Razred nije upisan'}</p><p>Pregledaj odgovore, kôd i veze. Uvezeni zapis je učenikova lokalna tvrdnja; hash potvrđuje podudaranje sadržaja, ne autentičnost. Klikni <b>Ponovi provjeru na ovom računalu</b> za novo izvršavanje ugrađenog scenarija.</p><button onClick={circuit}>Pregledaj sklop i kôd</button></section>}
    <section data-lesson-step="1" tabIndex={-1}><h3>1 · Prije početka</h3><p>{l.before}</p><dl className="lesson-concepts">{l.concepts.map(c=><div key={c.term}><dt>{c.term}</dt><dd>{c.explanation}</dd></div>)}</dl></section>
    <section data-lesson-step="2" tabIndex={-1}><h3>2 · Spojevi i vođeni primjer</h3><table><thead><tr><th>Priključci / veza</th><th>Objašnjenje</th></tr></thead><tbody>{l.connections.map(([a,b])=><tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody></table><p className="lesson-small">Predloženi GPIO-i odgovaraju početnom kodu. Možeš koristiti druge podržane GPIO-e ako prilagodiš kôd i spojeve.</p><pre className="lesson-code"><code>{l.guided}</code></pre><button onClick={circuit}>Otvori Sastavljanje i editor</button></section>
    <section data-lesson-step="3" tabIndex={-1}><h3>3 · Samostalni rad</h3><ol>{l.steps.map(s=><li key={s}>{s}</li>)}</ol><details><summary>Pomoć kada ne radi</summary><ul>{l.tips.map(s=><li key={s}>{s}</li>)}</ul></details></section>
    <section className="lesson-check" data-lesson-step="4" tabIndex={-1}>{l.number===4&&<p>Početni V4 predložak već ostvaruje dio funkcionalnosti. Njegovih 8/10 prema ranijoj rubrici pripada pripremljenom predlošku; dodavanje prikaza vlage donosi preostala 2 boda. Nastavnik razumijevanje provjerava zasebno.</p>}<h3>4 · Pomoćna lokalna provjera</h3><ul>{l.criteria.map(s=><li key={s}>{s}</li>)}</ul><p>Ova pomoćna procjena pokreće kopiju trenutačnog koda i sklopa te sama mijenja ulaze. Lokalni rasponi i pojednostavljeni scenariji ne potvrđuju ispunjenost službenih kriterija. U školskom pokušaju vrijede uvjeti objavljene rubrike uz spremljenu reviziju i službeni rezultat poslužitelja. Traje približno 2–25 s. Nacrt i početni okoliš ostaju sačuvani.</p><div className="lesson-inline-actions"><button className="primary" onClick={run} disabled={busy}>{busy?'Provjera je u tijeku…':teacher?'Ponovi provjeru na ovom računalu':'Provjeri rad'}</button>{busy&&<button onClick={cancel}>Prekini provjeru</button>}</div><p role="status" aria-live="polite">{progress}</p>
      {r&&<><p className={`lesson-result-title ${fresh&&passed===r.checks.length?'passed':''}`}><b>{passed}/{r.checks.length}</b> pomoćnih lokalnih opažanja · {fresh?'odgovara trenutačnom kodu i sklopu':'zapis je zastario — ponovi provjeru'}</p><p className="lesson-small">{new Date(r.finishedAt).toLocaleString('hr-HR')} · Provjera {r.checkerVersion}. Lokalni zapis može se uređivati i nije ovjerena ocjena.</p><div className="lesson-results">{r.checks.map((c,i)=><details key={c.id+i} className={c.passed?'passed':'failed'} open={!c.passed}><summary>{c.passed?'✓':'!'} {c.title} · {c.passed?'prolazi':'potreban ispravak'}</summary><p><b>Očekivano:</b> {c.expected}</p><p><b>Opaženo:</b> {c.observed}</p></details>)}</div></>}
    </section>
    <section data-lesson-step="5" tabIndex={-1}><h3>5 · Odgovori i dokazi</h3><p>Ovdje zapiši svoja opažanja. Nastavnik zasebno pregledava razumijevanje, objašnjenje i samostalnu promjenu. Funkcionalni bodovi programa ne ocjenjuju obrazloženja.</p><div className="lesson-student"><label>Ime i prezime<IdentityInput key={p.id+'-student'} onValidityChange={setStudentValid} value={work.student} limit={STUDENT_NAME_LIMIT} onChange={value=>change({...work,student:value})} autoComplete="name"/></label><label>Razred / grupa<IdentityInput key={p.id+'-group'} onValidityChange={setGroupValid} value={work.group} limit={CLASS_NAME_LIMIT} onChange={value=>change({...work,group:value})}/></label></div>{l.questions.map((q,i)=><label className="lesson-answer" key={q}>{i+1}. {q}<textarea value={work.answers[i]} maxLength={2000} rows={3} onChange={e=>change({...work,answers:work.answers.map((a,j)=>j===i?e.target.value:a)})}/></label>)}</section>
    <section className="lesson-submit" data-lesson-step="6" tabIndex={-1}><h3>6 · Predaja</h3><p>ZIP sadrži sklop, sve projektne datoteke, upute, odgovore i zapis provjere. Nakon izmjene koda ili sklopa ponovi provjeru. Moguće je predati i rezultat s pogreškama radi nastavnikove povratne informacije.</p><button className="primary" onClick={submit} disabled={busy||!studentValid||!groupValid}>{readSchoolBinding(p)?'Preuzmi dodatnu ZIP kopiju':'Preuzmi ZIP za predaju'}</button><FinishGuidance project={p}/></section>
  </article>;
}
