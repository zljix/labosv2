import {yearConditions} from '../putanje/yearTrials';
import {thirdYear,parts} from '../putanje/plan';
import {forTrack,parent} from '../dvosati/native';
import {stationVersion,type StationId} from '../network/stationLab';
import {stationDetails} from '../network/stationCourse';
import {mqttVersion,type MqttId} from '../network/mqttLab';
import {mqttDetails} from '../network/mqttCourse';
import {advancedExercise,courseDetails} from '../network/httpCourse';
import {CollectionDownload} from './CollectionDownload';
import {CollectionMaterials, type ExerciseId} from './CollectionMaterials';
import {practices} from './collectionPlans';
import type {PracticeKey} from './collectionSimulation';
import {extraProjects} from './CollectionProgram';
import {useState} from 'react';
import {appAsset} from '../platform/assets';
import {download} from '../project/archive';
import type {Project} from '../project/model';
import titles from './iotUsTitles.json';
import {programUrl, type RunnableId, type Edition} from './IotUsPilot';

export const tracks = {iot: 'Internet stvari', us: 'Ugradbeni sustavi'} as const;
export type Track = keyof typeof tracks;
export type Collection = Track | 'urs' | 'urs-lv' | 'intro';
const asset = (name: string) => appAsset('zbirke/P0/' + name);
const word = (edition: 'Arduino' | 'MicroPython') => asset('LV_P0_' + edition + '_v14.docx');
export const workFile = 'zbirka.json';
export function collectionWork(project: Project): {track:Track; exercise:RunnableId} | undefined {
  if (!project.files[workFile] || project.language !== 'micropython') return;
  try {
    const data = JSON.parse(project.files[workFile]);
    if ((data?.exercise === 'P0' || data?.exercise === 'V1.4' || extraProjects.includes(data?.exercise)) && data.edition === 'MicroPython' &&
      data.instructions === 'v14' && (data.track === 'iot' || data.track === 'us')) {
      return {track:data.track, exercise:data.exercise};
    }
  } catch { return; }
}

export function sequence(track: Track) {
  const ids = Object.keys(titles) as (keyof typeof titles)[];
  const chapter = (n: number) => ids.filter(id => id.startsWith('V' + n + '.'));
  return [...chapter(1), ...(track === 'iot' ? chapter(2) : [...chapter(3), 'V2.S' as const]), ...chapter(4)];
}

interface CatalogProps {
  track: Track;
  busy: boolean;
  initialEdition?: Edition;
  initialExercise?: ExerciseId;
  activeLesson?: PracticeKey;
  open: (track: Track, exercise: RunnableId) => void;
  simulate: (key: PracticeKey) => void;
}

export function IotUsCatalog({track, busy, open, simulate, initialEdition, initialExercise, activeLesson}: CatalogProps) {
  const year = thirdYear(track);
  const order = sequence(track);
  const available: ExerciseId[] = ['P0',...order];
  const key = 'labos.zbirka.v14.' + track;
  function prior(field:string) { try{return localStorage.getItem(key+'.'+field)}catch{return null} }
  function remember(field:string,value:string) { try{localStorage.setItem(key+'.'+field,value)}catch{} }
  const [edition, setEdition] = useState<Edition>(initialEdition ?? (prior('edition')==='Arduino'?'Arduino':'MicroPython'));
  const [id,setId] = useState<ExerciseId>(() => {
    const saved=prior('exercise') as ExerciseId;
    return initialExercise ?? (available.includes(saved)?saved:'P0');
  });
  const activeId = activeLesson?.annualId ?? activeLesson?.yearId ?? activeLesson?.pilotId;
  const [choice, setChoice] = useState(() => activeId ?? prior('dvosat'));
  const current = year.find(lesson => lesson.id === choice) ?? year[0];
  const pilotId = forTrack(track).find(id => id === current.id);
  const firstPart = parts(track, current)[0];
  const standard: PracticeKey = pilotId && pilotId !== 'C1-01'
    ? {track, exercise:parent[pilotId], edition, pilotId}
    : {...firstPart, yearTrack:track, yearId:current.id, edition};
  const alternate: PracticeKey | undefined = !pilotId
    ? {track, exercise:firstPart.exercise, edition, annualId:current.id}
    : pilotId === 'C1-01' ? {track, exercise:parent[pilotId], edition, pilotId} : undefined;
  const returning = activeId === current.id && activeLesson?.edition === edition ? activeLesson : undefined;
  // These lessons have their own program or two-hour experiment in the annual starter.
  const selected = returning ?? (Object.hasOwn(yearConditions, current.id) && alternate ? alternate : standard);
  const usesAlternate = selected.annualId || (selected.pilotId === 'C1-01');
  const other = usesAlternate ? standard : alternate;
  const [showExercises, setShowExercises] = useState(Boolean(initialExercise && !activeId));
  const station=stationVersion(track+'/'+id)?stationDetails[id as StationId]:undefined;
  const course=advancedExercise(track+'/'+id), mqtt=mqttVersion(track+'/'+id)?mqttDetails[id as MqttId]:undefined;

  return <section className="urs-catalog" aria-label={tracks[track]}>
    <h3>{tracks[track]} · 3. razred</h3>
    <div className="urs-filters course-selectors">
      <label>Dvosat · 90 min
        <select value={current.id} onChange={event => {
          const id = event.target.value;
          setChoice(id);
          remember('dvosat', id);
          setShowExercises(false);
        }}>
          {year.map(l => <option key={l.id} value={l.id}>{l[track]}. {l.id} · {l.title}</option>)}
        </select>
      </label>
      <label>Programska izvedba
        <select value={edition} onChange={event => {
          const language = event.target.value as Edition;
          setEdition(language);
          remember('edition', language);
        }}>
          <option>MicroPython</option><option value="Arduino">Arduino/C++</option>
        </select>
      </label>
    </div>
    <p>{current.task}</p>
    <p><strong>Dokaz rada</strong> {current.proof}</p>
    <button className="primary course-launch" disabled={busy} onClick={() => simulate(selected)}>
      Otvori {current.id} · {current.title} · {edition === 'Arduino' ? 'Arduino/C++' : edition}
    </button>
    {other && <details className="catalog-technical" key={current.id}>
      <summary>Dodatna izvedba dvosata {current.id}</summary>
      <button disabled={busy} onClick={() => simulate(other)}>
        Otvori {current.id} {other.annualId ? 'sa školskom rubrikom' : other.pilotId ? 'sa zajedničkim zapisnikom' : 'po dijelovima'}
      </button>
    </details>}
    <details className="course-exercises" open={showExercises} onToggle={e => setShowExercises(e.currentTarget.open)}>
      <summary>Pojedinačne vježbe i materijali</summary>
      <label>Vježba
        <select value={id} onChange={e => {setId(e.target.value as ExerciseId);remember('exercise',e.target.value)}}>
          {available.map(code => <option key={code} value={code}>{code} · {titles[code]}</option>)}
        </select>
      </label>
    <h4>{id} · {titles[id]}</h4>
    <p>{station?station.steps[0]:mqtt?mqtt.steps[0]:course?courseDetails[course].instructions:id==='V2.1'?'U virtualnom pregledniku usporedi tri mjerenja, pošalji OPEN, CLOSE i AUTO te pronađi potvrde pločice.':practices[id].task}</p>
    {edition==='Arduino'&&<p>Gotov primjer možeš odmah pokrenuti. Za izmjenu programa otvori opciju Prevedi i provjeri dostupnost prevoditelja za odabranu pločicu. Pripremi paket prije rada bez mreže.</p>}
    <button disabled={busy} onClick={()=>simulate({track,exercise:id,edition})}>Otvori pojedinačnu vježbu {id} · {titles[id]}</button>
    {track==='us' && id==='V3.7' && <button disabled={busy} onClick={()=>simulate({track:'iot',exercise:'V2.1',edition})}>Otvori HTTP pripremu iz V2.1</button>}
    {track==='us' && id==='V3.7' && <button disabled={busy} onClick={()=>simulate({track:'iot',exercise:'V2.3',edition})}>Usporedi HTTP i MQTT u V2.3</button>}
    <details><summary>Radni list, početni programi i upute</summary>
    {edition==='MicroPython' && (id==='P0'||id==='V1.4') && <button disabled={busy} onClick={()=>open(track,id)}>Otvori ili nastavi {id} · MicroPython</button>}
    {edition==='MicroPython' && (id==='V1.2'||id==='V1.3'||id==='V4.2'||id==='V4.3') &&
      <button className="primary" disabled={busy} onClick={()=>open(track,id==='V4.2'?'V4.3':id)}>{id.startsWith('V4')?'Otvori zajednički projekt V4.2 i V4.3':'Otvori ili nastavi '+id+' · MicroPython'}</button>}
    <CollectionMaterials key={id+edition} id={id} edition={edition} track={track}/>
    </details>
    <details className="catalog-technical"><summary>Redoslijed zbirke · {order.length + 1} vježbi</summary>
      <p>P0 je uključen u temu 1.1. Putanja ima 65 sati VPUP-a i 75 sati UTR-a, uz 60 sati samostalnih aktivnosti učenika.</p>
      <ol>{order.map(id => <li key={id}><b>{id}</b> · {titles[id]}
        {track === 'us' && id === 'V3.7' && <p>U temi 3.7 slijede dva sata vođene pripreme iz V2.1 i dijela V2.3, zatim dva sata V2.S i tri sata individualne provjere.</p>}
      </li>)}</ol>
      <CollectionDownload href={appAsset('zbirke/Popis_vjezbi_IoT_US.csv')}>Preuzmi nastavnički popis za obje zbirke (CSV)</CollectionDownload>
    </details>
    </details>
  </section>;
}

export function P0Instructions({track, project, run, edit, catalog}: {
  track: Track; project: Project; run: () => void; edit: () => void; catalog: () => void;
}) {
  return <article className="lesson-content"><div className="lesson-title"><div>
    <span className="lesson-kicker">{tracks[track]} · MicroPython · 1 sat VPUP-a</span>
    <h2>P0 · {titles.P0}</h2></div><button onClick={catalog}>Moja zbirka</button></div>
    <section><h3>1 · Predvidi ispis</h3><p>Program šalje tekst u konzolu. MESSAGE određuje poruku, a REPORT_MS razmak između dviju poruka u milisekundama. Koliko ćeš sekundi čekati kad je REPORT_MS jednak 2000?</p></section>
    <section><h3>2 · Isprobaj u pregledniku</h3><p>Pokreni program i pričekaj dva retka s istom porukom. Zaustavi ga, otvori main.py i u navodnicima uz MESSAGE upiši vlastitu oznaku. Ostavi REPORT_MS na 2000 i ponovno pokreni program.</p>
      <div className="lesson-inline-actions"><button onClick={run}>Pokreni P0</button><button onClick={edit}>Otvori main.py</button></div></section>
    <section><h3>3 · Provjeri vlastitu poruku nakon ponovnog pokretanja</h3><p>Preuzmi Word i svoj trenutačni program. Zaustavi simulaciju i pokreni vlastiti program od početka. Usporedi oznaku i interval s izvornim ispisom.</p>
      <div className="lesson-inline-actions"><CollectionDownload href={word('MicroPython')}>Učenički Word v14</CollectionDownload>
        <CollectionDownload href={programUrl('P0','MicroPython')}>Početni program</CollectionDownload>
        <button onClick={() => download('main.py', project.files[project.entryFile], 'text/plain')}>Preuzmi moj main.py</button></div>
      <p>U Word priloži dva retka početnog ispisa, izmijenjene postavke i dva retka nakon ponovnog pokretanja simulatora.</p>
    </section></article>;
}
