import {StudentLibraryPanel} from './StudentLibraryPanel';
import {benchGroup, benchGoals} from '../grading/benchEvidence';
import {MeasurementBench} from './MeasurementBench';
import type {Wire} from '../circuit/model';
import {libraryChanges} from '../grading/libraryPractice';
import {trialFile,responseFile} from '../grading/snapshot';
import {practiceCriteria} from '../grading/practiceCriteria';
import {answerChoices} from '../grading/collections';
import {StationEvidence} from './CollectionMaterials';
import {practices} from './collectionPlans';
import type {PracticeKey} from './collectionSimulation';
import titles from './iotUsTitles.json';
import type {Project} from '../project/model';
import {PracticeCapture, type PracticeRun, type SaveCapture} from './CaptureButtons';

export function PracticePanel({lesson,project,run,circuit,edit,save,catalog,trial,capture,go,version,removeWire}:{
  removeWire:(w:Wire)=>void;version:number;lesson:PracticeKey;project:Project;run:()=>void;circuit:()=>void;trial:PracticeRun;capture:SaveCapture;
  edit:(path:string)=>void;save:(files:Record<string,string>)=>void;catalog:()=>void;go:(step:number)=>void;
}){
  const {exercise,edition}=lesson,plan=practices[exercise],library=edition==='Arduino'?'ventil.h':'ventil.py';
  const observed=project.files['pocetni-pokus.txt']||'',changed=project.files['izmijenjeni-pokus.txt']||'';
  const criteria=practiceCriteria[exercise];
  const group=benchGroup(lesson.track+'/'+exercise), goals=version===2 && group ? benchGoals[group] : undefined;
  const libraryChange=version===2?libraryChanges[exercise]:undefined;
  const next=!project.files[trialFile(0)]?1:!project.files[trialFile(1)]?2:3;
  if(version===3 && (exercise==='V4.2'||exercise==='V4.3')) return <StudentLibraryPanel {...{lesson,project,run,edit,save,trial,capture,catalog}}/>;
  return <article className="lesson-content"><div className="lesson-title"><div>
    <span className="lesson-kicker">{lesson.track==='iot'?'Internet stvari':'Ugradbeni sustavi'} · {edition} · ESP32-S3</span>
    <h2>{exercise} · {titles[exercise]}</h2></div><button onClick={catalog}>Moja zbirka</button></div>
    {next>1&&<button className="lesson-resume" onClick={()=>go(next)}>{next===2?'Početni pokus spremljen · prijeđi na izmjenu':'Oba pokusa spremljena · otvori tumačenje'}</button>}
    {plan.rig==='network'&&<p>Naredbe dolaze iz niza PORUKE u programu. Lokalni model prikazuje događaje razmjene bez prijave na Wi-Fi ili školsku uslugu.</p>}
    <section><h3 tabIndex={-1} id="collection-step-1">1 · Predvidi i pokreni</h3><p>{plan.task}</p>
      <div className="lesson-inline-actions"><button className="primary" onClick={run}>Pokreni simulaciju</button><button onClick={circuit}>Otvori sklop i ulaze</button></div>
      {plan.rig!=='console'&&<p>U prikazu sklopa mijenjaj dostupne ulaze dok program radi. Za prespajanje zaustavi program, promijeni vodič i pokreni ponovno.</p>}
      <p><b>Za {goals?2:3} boda.</b> {criteria.baseline}</p>
      {goals && <p><b>Za 1 bod na mjernoj postaji.</b> {goals[0]}</p>}
      <PracticeCapture project={project} index={0} run={trial} save={capture}/>
      {observed&&<details><summary>Spremljeni ispis početnog pokusa</summary><pre>{observed}</pre></details>}
    </section>
    <section><h3 tabIndex={-1} id="collection-step-2">2 · Promijeni i ponovi</h3>{!libraryChange&&<p>{plan.change}</p>}
      {exercise==='P0'&&<p>Simulator kreće od 1000 ms. Promijeni PORUKA i INTERVAL_MS. Spremi početni i promijenjeni ispis te usporedi vremenske oznake.</p>}
      {exercise==='V1.4'&&<p>Simulator traži pet novih redaka. Nakon izmjene pričekaj pet novih uzoraka i iz njihovih vremenskih oznaka izračunaj četiri razmaka. Za vremena 0, 3 i 6 s oba razmaka traju 3 s. Za temperature 21, 23 i 22 °C raspon je 23 − 21 = 2 °C.</p>}
      {exercise==='V2.1'&&<p>Usporedi identifikator iste naredbe u zahtjevu i potvrdi. Redni broj uzorka prati mjerenje. U Wordu usporedi i identifikatore uređaja i pokretanja iz simuliranog mrežnog prometa.</p>}
      <p><b>Za {goals?3:5} {goals?'boda':'bodova'}.</b> {libraryChange??criteria.change}</p>
      {goals && <p><b>Za 2 boda na mjernoj postaji.</b> {goals[1]}</p>}
      {edition==='Arduino'&&<p>Nakon promjene programa ili biblioteke ponovno prevedi kod za simulaciju.</p>}
      <div className="lesson-inline-actions"><button onClick={()=>edit(project.entryFile)}>Uredi {project.entryFile}</button>
        {library in project.files&&<button onClick={()=>edit(library)}>Uredi {library}</button>}</div>
      <PracticeCapture project={project} index={1} run={trial} save={capture}/>
      {changed&&<details><summary>Spremljeni ispis izmijenjenog pokusa</summary><pre>{changed}</pre></details>}
    </section>
    <section><h3 tabIndex={-1} id="collection-step-3">3 · Objasni rezultat</h3><label>{plan.question} Pisani zaključak čita nastavnik.
      <textarea maxLength={3000} value={project.files['zakljucak.txt']??''} onChange={e=>save({'zakljucak.txt':e.target.value})}/></label>
      <label className="lesson-answer">{criteria.question} · 2 boda
        <select value={project.files[responseFile]??''} onChange={e=>save({[responseFile]:e.target.value})}>
          <option value="">Odaberi odgovor</option>{answerChoices(exercise,project).map(c=><option value={c.value} key={c.value}>{c.text}</option>)}
        </select></label>
    </section>
    <MeasurementBench graded={Boolean(goals)} exercise={exercise} project={project} save={save} remove={removeWire}/>
    <StationEvidence track={lesson.track} guide="v14" id={exercise} edition={edition}/>
  </article>;
}
