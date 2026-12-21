import { StudyHelp } from './StudyHelp';
import { studyFor } from './study';
import {isWorkshop} from './iot/definitions';
import {Workshop} from './iot/Workshop';
import {BookSources} from './iot/BookSources';
import {ExtensionLab} from './ExtensionLab';
import {isExtension} from './extensionScenarios';
import {isPlanPilot} from './planPilots';
import {PlanPilotLab} from './PlanPilotLab';
import { LessonScene } from './context/Scene';
import {usLessons,planRows} from './usPracticum';
import {iotPracticum} from './iotPracticum';
import {isFieldLesson} from './fieldLessons';
import {TouchBusLab} from './TouchBusLab';
import {TouchCalibrationLab} from './TouchCalibrationLab';
import {FieldWorksheet} from './FieldWorksheet';
import {calibrationCaptureState,lessonEvidence} from './lessonEvidence';
import {isRestStation} from '../dvosati/restEvidence';
import {isNetworkLesson} from './networkLesson';
import {ResultTable} from './ResultTable';
import {NetworkWorksheet} from './NetworkWorksheet';
import {isVoiceLesson} from './voiceLesson';
import {VoiceWorksheet} from './VoiceWorksheet';
import {isTemperatureGraphLesson} from './temperatureSamples';
import {independentProject} from '../putanje/webExample';
import {strToU8} from 'fflate';
import {FourthPlan} from '../putanje/FourthPlan';
import {BenchSummary} from '../putanje/PhysicalWork';
import {Submission} from '../putanje/Submission';
import {keepStart, versions, savedVersion} from '../putanje/archive';
import {fourthLesson,simulatorYear,fourthUrl} from '../putanje/plan';
import {pathUnit} from './catalog';
import {compileProgram} from './web-check';
import { isStation } from '../dvosati/guide';
import { StationPanel } from '../dvosati/StationPanel';
import HumidityLab from './HumidityLab';
import ContinueProject from './ContinueProject';
import { capture, webReplayHint } from './experiments';
import { criteriaFor } from './rubrics.js';
import { SchoolOpening, SchoolControls, type SchoolContext } from './SchoolWork';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { useOffline } from '../platform/offline';
import { download } from '../project/archive';
import { topicUnits, courses, pathNames, pathUrl, plcLessons, plcRequired, type PathId, type Unit } from './catalog';
import { previousProjectUnit, fresh, importDraft, jsonDraft, readDraft, writeDraft, type Draft } from './drafts';
import { report } from './report';
import ScenarioLab from './ScenarioLab';
import WebLab from './WebLab';
import './grade4.css';

function PlcList() {
  const link = (id: string) => '?' + new URLSearchParams({ plc: id, povratak: 'us2' });
  const render = (regular: boolean) =>
    plcLessons
      .filter((p) => plcRequired.includes(p.id) === regular)
      .map((p) => (
        <a key={p.id} href={link(p.id)}>
          <b>{p.id}</b>
          <span>{p.title}</span>
          <small>90 min</small>
        </a>
      ));
  return (
    <section className="g4-group">
      <h2>Programirljivi logički upravljači</h2>
      <p>
        Šest pokusa izvodiš na virtualnom PLC panelu. U pet dodatnih simulacija ispituješ prekide vodova, uzorkovanje, brojanje predmeta, obrat pogona i jednakost LAD/FBD programa. Svaki dvosat traje 90 minuta.
      </p>
      <div className="g4-list">{render(true)}{simulatorYear('us2').filter(l=>/^PLC1[1-5]$/.test(l.id)).map(l=><a key={l.id} href={pathUrl('us2',l.id)}><b>{l.id}</b><span>{l.title}</span><small>90 min</small></a>)}</div>
      <details>
        <summary>Četiri zamjenska PLC pokusa</summary>
        <div className="g4-list">{render(false)}</div>
      </details>
    </section>
  );
}
function Catalog({ path }: { path: PathId }) {
  const groups = [...new Set(courses[path].map((u) => u.group))];
  return (
    <>
      {groups.map((group) => (
        <div key={group}>
          <section className="g4-group">
            <h2>{group}</h2>
            <div className="g4-list">
              {topicUnits(path)
                .filter((u) => u.group === group)
                .map((u) => (
                  <a href={pathUrl(path, u.id)} key={u.id}>
                    <b>{u.id}</b>
                    <span>{u.title}</span>
                    <small>{u.id.includes('.') ? '90 min · dio '+u.id.split('.')[0] : u.sim + ' nast. h'}</small>
                  </a>
                ))}
            </div>
          </section>
          {path === 'us2' && group === 'Mikroupravljači' && <PlcList />}
        </div>
      ))}
    </>
  );
}
function Checks({ d }: { d: Draft }) {
  if (!d.checks.length) return null;
  return (
    <section className="g4-panel" aria-live="polite">
      <h2>Rezultat samoprovjere</h2>
      <p>
        {d.checks.filter((r) => r.pass).length} od {d.checks.length} provjera zadovoljava kriterij.
      </p>
      <ul>
        {d.checks.map((c, i) => (
          <li key={i}>
            <b>
              {c.pass ? 'Prolazi' : 'Doradi'} · {c.label}
            </b>
            {!c.pass && (
              <p>
                Očekivano {c.expected}. Opaženo {c.actual}.
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
function StudentWork({ path, unit, context }: { path: PathId; unit: Unit; context?: SchoolContext }) {
  const [sceneHost, setSceneHost] = useState<HTMLDivElement | null>(null);
  const [schoolState, setSchoolState] = useState(context?.state);
  const scope = context?.scope ?? 'osobni';
  const readOnly = Boolean(schoolState?.locked || schoolState?.pending);
  const [d, setDraft] = useState<Draft>(),
    latest = useRef<Draft | undefined>(undefined),
    revision = useRef(0);
  const updates = useRef<BroadcastChannel | undefined>(undefined);
  const pending = useRef<Draft | undefined>(undefined),
    writing = useRef<Promise<void> | undefined>(undefined);
  const blocked = useRef(false),
    alive = useRef(true);
  const [projectLoad, setProjectLoad] = useState(0);
  const [message, setMessage] = useState(''),
    [save, setSave] = useState('Učitavanje…'),
    [busy, setBusy] = useState(false),
    [reload, setReload] = useState(0);
  useEffect(() => {
    alive.current = true;
    let current = true;
    readDraft(path, unit.id, scope)
      .then(async(row) => {
        if(!context&&fourthLesson(path,unit.id))await keepStart([scope,path,unit.id].join('/'),unit.id+'.json',strToU8(jsonDraft(fresh(path,unit.id))));
        if (!current) return;
        if (context && (row.revision === 0 || context.state?.locked)) row.draft = context.initial;
        latest.current = row.draft;
        revision.current = row.revision;
        blocked.current = false;
        setDraft(row.draft);
        setSave(row.revision ? 'Spremljeno na uređaju' : 'Novi rad');
        setMessage('');
      })
      .catch((e) => {
        if (!current) return;
        const initial = context?.initial ?? fresh(path, unit.id);
        latest.current = initial;
        setDraft(initial);
        blocked.current = true;
        setSave('Privremeni rad');
        setMessage('Pohrana nije dostupna. Izvezi JSON prije odlaska. ' + e.message);
      });
    return () => {
      current = false;
      alive.current = false;
    };
  }, [path, unit.id, reload, scope]);
  useEffect(() => {
    if (!('BroadcastChannel' in window)) return;
    const channel = new BroadcastChannel(
      'labos-putanje4:' + location.pathname + ':' + scope + '/' + path + '/' + unit.id,
    );
    updates.current = channel;
    channel.onmessage = () => {
      if (blocked.current || pending.current || writing.current) return;
      void readDraft(path, unit.id, scope)
        .then((row) => {
          if (
            !alive.current ||
            blocked.current ||
            pending.current ||
            writing.current ||
            row.revision <= revision.current
          )
            return;
          revision.current = row.revision;
          latest.current = row.draft;
          setDraft(row.draft);
          setReload((n) => n + 1);
        })
        .catch((e) => {
          if (alive.current) setMessage(e.message);
        });
    };
    return () => {
      channel.close();
      updates.current = undefined;
    };
  }, [path, unit.id, scope]);
  function flush(): Promise<void> {
    if (writing.current) return writing.current;
    if (!pending.current || blocked.current) return Promise.resolve();
    writing.current = (async () => {
      try {
        while (pending.current) {
          const next = pending.current;
          pending.current = undefined;
          revision.current = await writeDraft(next, revision.current, scope);
        }
        if (alive.current) {
          setSave('Spremljeno na uređaju');
          updates.current?.postMessage(revision.current);
        }
      } catch (e) {
        blocked.current = true;
        if (alive.current) {
          setMessage((e as Error).message);
          setSave('Lokalne promjene čekaju spremanje');
        }
      } finally {
        writing.current = undefined;
      }
    })();
    return writing.current;
  }
  function change(patch: Partial<Draft>) {
    if (!latest.current || readOnly) return;
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setDraft(next);
    pending.current = next;
    if (!blocked.current) {
      setSave('Spremanje…');
      void flush();
    }
  }
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (writing.current || pending.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, []);
  const lock = useRef(false);
  async function run(task: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage('');
    try {
      await task();
    } catch (e) {
      setMessage((e as Error).message || 'Pokus nije uspio.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const navigate = (e: MouseEvent<HTMLElement>) => {
    const a = (e.target as Element).closest('a');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target === '_blank') return;
    if (busy) {
      e.preventDefault();
      return;
    }
    if (writing.current || (blocked.current && pending.current)) {
      e.preventDefault();
      void flush().then(() => {
        if (!blocked.current) location.assign(a.href);
      });
    }
  };
  if (!d) return <p role="status">Učitavanje spremljenog rada…</p>;
  const lesson=simulatorYear(path).find(l=>l.id===unit.id),special=isWorkshop(d.unit)||d.unit==='Z5.3'||isStation(d.unit)||isExtension(d.unit)||isPlanPilot(d.unit);
  const rubricVersion = schoolState?.rubric?.checkerVersion ?? context?.rubricVersion;
  const guide = lesson && !(unit.id === 'Z2.2' && rubricVersion === '29C.1') ? studyFor(path, unit.id) : undefined;
  const graphLesson = isTemperatureGraphLesson(unit.id);
  const temperatureLesson = graphLesson || (unit.id === 'Z2.2' && rubricVersion !== '29C.1');
  const voiceLesson=isVoiceLesson(unit.id);
  const networkLesson=isNetworkLesson(unit.id);
  const evidence=lessonEvidence(unit.id);
  const calibrationCapture = unit.id === 'Z1.4' ? calibrationCaptureState(d) : undefined;
  const practicum=path==='iot2'?iotPracticum[unit.id]:undefined;
  const engine=lesson&&!evidence&&!temperatureLesson&&!special?{...d,unit:lesson.first}:d;
  const schedule=lesson?simulatorYear(path):[],position=schedule.findIndex(l=>l.id===unit.id);
  const archiveScope=[scope,path,unit.id].join('/');
  async function adopt(start:Draft){
    if(lesson&&!context){
      start.origin=crypto.randomUUID();
      await keepStart(archiveScope,start.origin+'.json',strToU8(jsonDraft(start)));
    }
    change(start);
  }
  const previous = previousProjectUnit(path, unit.id);
  const base = path + '-' + unit.id,
    order = topicUnits(path),
    idx = order.findIndex((u) => u.id === unit.id);
  return (
    <article onClickCapture={navigate}>
      <nav className="g4-nav">
        <a href={pathUrl(path)}>← {pathNames[path]}</a>
        <a href="?izbornik=putanje">Sve nastavne putanje</a>
      </nav>
      <header className="g4-heading">
        <span>
          {unit.group} · {unit.id}
        </span>
        <h1>{unit.title}</h1>
        <p>{unit.id === 'Z2.1' ? 'Jedan uzorak je par vremena i očitane temperature. Na vodoravnoj osi grafa očitavaš vrijeme u milisekundama, a na okomitoj temperaturu u stupnjevima Celzija. Maksimum je najveća prihvaćena vrijednost.' :
          unit.id === 'Z2.3' ? 'U Z2.2 razlikovao si izostanak od izmjerene nule. Ovdje svako očitanje ima broj. Program odlučuje ulazi li taj broj u izračun maksimuma. Kad uspoređuješ dva pravila, zadrži iste vrijednosti i vremena.' :
          temperatureLesson ? 'Vremenska serija povezuje svaki trenutak s očitanjem senzora. U ovom modelu senzor može izmjeriti od −40 do 85 °C, uključujući obje granice.' : unit.concept}</p>
        <small>
          Ishodi {unit.outcomes} · {lesson ? lesson[path]+'. dvosat · 90 min · '+[...new Set([lesson.first,lesson.second])].join(' / ') : 'godišnji sati ' + unit.hours[path] + ' · ' + unit.sim + ' nastavnih sati u simulatoru'}
        </small>
      </header>
      {lesson && <nav className="g4-shortcuts" aria-label="Dijelovi dvosata">
        {['Kontekst', 'Zadatak', 'Pokus', 'Rezultat', 'Zapisnik', ...(!context || schoolState ? ['Predaja'] : [])].map(label =>
          <button type="button" key={label} onClick={() => {
            const target = document.getElementById('g4-' + label.toLowerCase());
            target?.focus({preventScroll: true});
            target?.scrollIntoView({block: 'start'});
          }}>{label}</button>)}
      </nav>}
      {context && <p>{context.label}</p>}
      {lesson && <div ref={setSceneHost}/>}
      <section className="g4-panel g4-task">
        <h2 id="g4-zadatak" tabIndex={-1}>Što treba izvesti</h2>
        {guide && <p className="g4-prerequisite"><strong>Prije pokusa</strong> · {guide.before}</p>}
        <p>{unit.task}</p>
        {guide && <StudyHelp key={unit.id} guide={guide} id={unit.id} expanded={isWorkshop(unit.id)} />}
        {usLessons[unit.id] && <>
          <h3>Prvi školski sat · predviđanje i pokus A</h3>
          <ol><li><b>Predviđanje · 10 min.</b> {usLessons[unit.id].predict}</li>
          <li><b>Vođeni pokus · 20 min.</b> Pokreni zadani niz i zabilježi pokus A. {usLessons[unit.id].observe}</li>
          <li><b>Čitanje traga · 15 min.</b> U predviđanju navedi očekivani rezultat, a u zaključku navedi vrijeme i izlaz retka kojim ga možeš provjeriti.</li></ol>
          <label>Moje predviđanje prije pokusa A<textarea value={d.prediction??''} disabled={readOnly} maxLength={2000} onChange={e=>change({prediction:e.target.value})}/></label>
          {planRows[unit.id] && <fieldset disabled={readOnly}><legend>Plan provjere</legend>
            <p>{unit.id==='U4.1'?'Za svaki redak navedi posljedicu, mjeru, kriterij uspjeha i prioritet.':'Za svaki redak zadaj ulaz, očekivani izlaz i dopušteno kašnjenje u ms.'}</p>
            {planRows[unit.id].map((label,i)=><label key={label}>{label}<textarea maxLength={600} value={d.usPlan?.[i]??''} onChange={e=>{
              const rows=[...(d.usPlan??['','',''])];rows[i]=e.target.value;change({usPlan:rows});
            }}/></label>)}</fieldset>}
          <h3>Drugi školski sat · usporedba i primjena</h3>
          <ol><li><b>Pokus B · 20 min.</b> {usLessons[unit.id].compare} Odaberi „Izvedi usporedni pokus iz A” pa zabilježi pokus B.</li>
          <li><b>Samostalna provjera · 15 min.</b> {usLessons[unit.id].independent}</li>
          <li><b>Zaključak i predaja · 10 min.</b> Usporedi spremljene tablice A i B i upiši zaključak. U Word zapisniku provjeri predviđanje, dokaze i zaključak.</li></ol></>}
        {practicum && <>
          <h3>Prvi školski sat · priprema i pokus A</h3>
          <ol><li><b>Predviđanje · 10 min.</b> {practicum.question}</li>
          <li><b>Priprema · 10 min.</b> Učitaj vlastiti prethodni projekt ili početni primjer s dva mjerenja. Pregledaj početne retke i njihove oznake.</li>
          <li><b>Vođeni pokus · 25 min.</b> {practicum.investigate} Za usporedbu sačuvaj oba izvedena rezultata tipkama za pokuse A i B.</li></ol>
          <label>Moje predviđanje prije pokusa A<textarea disabled={readOnly} maxLength={2000}
            value={d.prediction??''} onChange={e=>change({prediction:e.target.value})}/></label>
          <h3>Drugi školski sat · samostalna provjera</h3>
          <ol><li><b>Samostalni pokus · 25 min.</b> {practicum.independent}</li>
          <li><b>Tumačenje · 10 min.</b> Usporedi dva zabilježena rezultata s predviđanjem. U zaključku navedi konkretan ID, vrijednost ili status koji potvrđuje tvoj odgovor.</li>
          <li><b>Zapisnik i predaja · 10 min.</b> Provjeri sadrži li Word zapisnik traženi dokaz. Za nastavak rada spremi i projekt u JSON-u.</li></ol>
        </>}
        {isFieldLesson(unit.id) && <FieldWorksheet id={unit.id} prediction={d.prediction??''} onPrediction={prediction=>change({prediction})}
          sketch={d.sketchRight??250} onSketch={sketchRight=>change({sketchRight})} disabled={readOnly}/>}
        {networkLesson && <NetworkWorksheet gateway={unit.id==='Z4.2'} prediction={d.prediction ?? ''} readOnly={readOnly}
          onPrediction={prediction=>change({prediction})}/>}
        {voiceLesson && <VoiceWorksheet synonym={unit.id==='Z3.2'} prediction={d.prediction ?? ''} readOnly={readOnly}
          onPrediction={prediction=>change({prediction})}/>}
        {graphLesson && <>
          <h3>Prvi školski sat · čitanje niza i pokus A</h3>
          {unit.id === 'Z2.1' ? <ol>
            <li><strong>Čitanje grafa · 10 min.</strong> Točka (2000 ms, 21 °C) znači da je senzor nakon dvije sekunde očitao 21 °C. U predviđanje upiši kako će se na grafu razlikovati 29 °C i 120 °C ako model prihvaća od −40 do 85 °C.</li>
            <li><strong>Pokus A · 20 min.</strong> Pokreni zadani niz od deset očitanja. Poveži tri retka iz tablice s mjestima na grafu. Zabilježi pokus A.</li>
            <li><strong>Očitanje maksimuma · 15 min.</strong> Nađi najvišu prihvaćenu točku. U zapisnik upiši vrijeme i temperaturu te objasni što znači križić kod 7000 ms.</li>
          </ol> : <ol>
            <li><strong>Predviđanje · 10 min.</strong> Program počinje s uključivim granicama −40 i 85 °C. Predvidi koje će od očitanja 60, 61, 82 i 120 °C promijeniti odluku kad gornju granicu spustiš na 60 °C.</li>
            <li><strong>Pokus A · 20 min.</strong> Pokreni zadani niz s početnim programom. Zabilježi pokus A i u zapisnik prepiši najveće prihvaćeno očitanje i njegovo vrijeme.</li>
            <li><strong>Čitanje programa · 15 min.</strong> Pronađi redak koji postavlja varijablu valjano. U zapisnik objasni zašto operator &lt;= prihvaća i samu granicu te koji se podatak pamti uz novi maksimum.</li>
          </ol>}
          <label>Moje predviđanje prije pokusa A<textarea disabled={readOnly} maxLength={2000}
            value={d.prediction ?? ''} onChange={e => change({prediction:e.target.value})}/></label>
          <h3>Drugi školski sat · pokus B i usporedba</h3>
          {unit.id === 'Z2.1' ? <ol>
            <li><strong>Novi uzorak · 20 min.</strong> Nakon desetog uzorka upiši 34 °C i vrijeme 11000 ms. Odaberi „Izvedi korak” i zabilježi pokus B. Ako si obrisao radni trag, prvo ponovno pokreni zadani niz.</li>
            <li><strong>Tumačenje · 15 min.</strong> Otvori spremljene grafove A i B. Usporedi oba maksimuma i njihova vremena. Objasni kako bi se promijenio zaključak kada bi odabrao najveći broj iz svih očitanja.</li>
            <li><strong>Predaja · 10 min.</strong> Preuzmi Word zapisnik. Provjeri sadrži li predviđanje, oba grafa i tvoj zaključak s jedinicama.</li>
          </ol> : <ol>
            <li><strong>Promjena pravila · 20 min.</strong> U upravljačkom programu promijeni samo gornju granicu s 85 na 60. Odaberi „Ponovi ulaze iz A s trenutačnim programom” i zabilježi pokus B.</li>
            <li><strong>Tumačenje · 15 min.</strong> Usporedi odluke pri 60, 61, 82 i 120 °C. U zapisnik upiši vremena promijenjenih odluka i oba maksimuma s vremenima. Objasni kako se zaključak promijenio iako je senzor poslao isti niz.</li>
            <li><strong>Provjera i predaja · 10 min.</strong> Odaberi „Provjeri niz s granicom 60 °C”. Preuzmi Word zapisnik i provjeri ima li oba grafa, promijenjene odluke i tvoje objašnjenje.</li>
          </ol>}
        </>}
        {temperatureLesson && !graphLesson && <>
          <h3>Prvi školski sat · čitanje uzoraka</h3>
          <ol>
            <li><strong>Predviđanje · 10 min.</strong> U svakom trenutku senzor može poslati broj ili očitanje može izostati. Prazno polje u simulatoru znači da broj nije stigao. Za prazno polje, 0 °C, 120 °C i 82 °C predvidi odluku i hoće li se na grafu pojaviti točka.</li>
            <li><strong>Pokus A · 20 min.</strong> Pokreni zadani niz. Pronađi sva četiri slučaja u tablici. Za svaki pročitaj vrijeme, odluku i razlog. Na grafu pronađi odgovarajuću točku ili prekid. Zabilježi pokus A.</li>
            <li><strong>Provjera granica · 15 min.</strong> Započni novi trag. Tipkom „Izvedi korak” ispitaj −41, −40, 85 i 86 °C. U zaključak upiši koja su dva granična očitanja prihvaćena i zašto. Sačuvaj izvorni pokus A za usporedbu.</li>
          </ol>
          <label>Moje predviđanje prije pokusa A
            <textarea disabled={readOnly} maxLength={2000} value={d.prediction ?? ''}
              onChange={e => change({prediction: e.target.value})}/>
          </label>
          <h3>Drugi školski sat · kontrolirana usporedba</h3>
          <ol>
            <li><strong>Pokus B · 20 min.</strong> U polje temperature upiši 0. Odaberi „Ponovi A sa zamjenom praznog očitanja”. Ostaju isti trenuci i sva druga očitanja. Zabilježi pokus B.</li>
            <li><strong>Tumačenje · 15 min.</strong> Otvori spremljene pokuse. U zapisnik upiši vrijeme promjene i za taj trenutak usporedi očitanje, razlog odluke i izgled grafa. Objasni što bi pogrešno zaključio kad bi se svaki izostanak automatski zamijenio nulom.</li>
            <li><strong>Predaja · 10 min.</strong> Preuzmi Word zapisnik i provjeri ima li tvoje predviđanje, oba označena grafa i zaključak. U školskoj dodjeli zatim predaj rad.</li>
          </ol>
        </>}
        <p>
          <strong>Dokaz rada</strong> {unit.proof}
        </p>
      </section>
      {(!lesson?simulatorYear(path).filter(child=>child.first===unit.id||child.second===unit.id):[]).map(child=><p key={child.id}><a href={fourthUrl(path,child)}>Otvori dvosat {child.id} · {child.title} (90 min)</a></p>)}
      {previous && !isWorkshop(d.unit) && (!context || schoolState) && !readOnly && <ContinueProject draft={d} previous={previous}
        attemptId={schoolState?.attemptId} userId={schoolState?.userId} run={run} busy={busy} replace={async (next) => {
          if (blocked.current) throw Error('Najprije izvezi rad ili učitaj zadnju spremljenu reviziju.');
          const hasSavedWork = revision.current > 0 || (context && jsonDraft(context.initial) !== jsonDraft(fresh(path, unit.id)));
          if (hasSavedWork && !window.confirm('Zamijeniti kod, bazu i dosadašnje pokuse ove vježbe? Tvoj zaključak ostaje spremljen.')) return;
          await adopt(next);
          await flush();
          if (!blocked.current) {
            setProjectLoad(n => n + 1);
            setMessage('Projekt iz ' + previous + ' spreman je za rad u ' + unit.id + '.');
          }
        }}/>}
      {lesson&&!special&&lesson.first.startsWith('I')&&<section className="g4-panel"><h2>Samostalan ulaz u projekt</h2><p>Primjer sadrži uređaje P1 i P2 te dva temperaturna mjerenja koja možeš odmah dohvatiti. Za nastavak vlastitog projekta koristi prijenos iz prethodne vježbe.</p>
      <button disabled={busy||readOnly} onClick={()=>run(async()=>{
       if(revision.current>0&&!window.confirm('Zamijeniti radni projekt početnim primjerom? Prije zamjene možeš izvesti JSON.'))return;
       const next=await independentProject(unit.id,compileProgram);
       await adopt({...next,prediction:d.prediction,note:d.note,experiments:undefined,previousSubmission:undefined,importedStart:undefined});setProjectLoad(n=>n+1);
      })}>Učitaj početni primjer s dva mjerenja</button></section>}
      <LessonScene.Provider value={lesson && sceneHost ? {id:unit.id,host:sceneHost} : null}>
      {isWorkshop(d.unit) ? <Workshop id={d.unit} d={d} change={change} disabled={busy || readOnly} run={run}/> :
       isExtension(d.unit) ? <ExtensionLab id={d.unit} d={d} change={change} disabled={busy || readOnly}/> :
       isPlanPilot(d.unit) ? <PlanPilotLab d={d} change={change} disabled={busy || readOnly}/> : d.unit === 'Z1.4' ? (
        <TouchCalibrationLab d={d} change={change} disabled={busy || readOnly}/>
      ) : d.unit==='Z1.3' ? <TouchBusLab d={d} change={change} disabled={busy || readOnly}/> : isStation(d.unit) ? <StationPanel d={d} change={change} disabled={busy || readOnly}/> : d.unit === 'Z5.3' ? <HumidityLab draft={d} change={change} disabled={busy || readOnly}/> : d.unit.startsWith('I') ? (
        <WebLab practicum={practicum} recordHttp={unit.id==='I6.1'} editClient={unit.id==='I12.3'} key={reload + '/' + projectLoad} draft={engine} change={change} busy={busy || readOnly} run={run} />
      ) : (
        <ScenarioLab key={reload} draft={engine} change={change} busy={busy || readOnly} run={run} />
      )}
      </LessonScene.Provider>
      {lesson && path==='iot2' && <BookSources d={d} change={change} disabled={busy || readOnly} run={run}/>}
      {busy && <p role="status">Izvođenje pokusa…</p>}
      {message && (
        <p className="g4-alert" role="alert">
          {message}
        </p>
      )}
      <Checks d={d} />
      {!temperatureLesson&&!special && <section className="g4-panel">
        {!practicum && <>
          <h2>Pokusi A i B</h2>
          <p>
            {evidence ? 'Spremi rezultate trenutačnog traga u A ili B. Otvori spremljene tablice za usporedbu.' : unit.id === 'U9'
              ? 'Zabilježi isti niz osvjetljenja prije i poslije promjene histereze.'
              : unit.id === 'U6'
                ? 'Zabilježi isti niz zahtjeva prije i poslije promjene pravila.'
                : unit.id.startsWith('I')
                  ? webReplayHint(engine.unit)
                  : 'Pokreni korak ili niz i zabilježi pokus A. Promijeni ulaz ili program, ponovi pokus i zabilježi B.'}
          </p>
          <div className="g4-actions">
            {(['A', 'B'] as const).map((slot) => (
              <button
                key={slot}
                disabled={busy || readOnly || (calibrationCapture && !calibrationCapture[slot])}
                onClick={() =>
                  run(async () => {
                    change({ experiments: { ...d.experiments, [slot]: capture(d) },
                      ...(evidence ? {[evidence.keys[slot==='A'?0:1]]:structuredClone(d.frames)} : {}),
                      ...(d.unit === 'U9' && slot === 'A' ? { baseline: structuredClone(d.frames) } : {}) });
                  })
                }
              >
                {d.experiments?.[slot] ? 'Zamijeni pokus ' : 'Zabilježi pokus '}
                {slot}
              </button>
            ))}
          </div>
          <p role="status">
            Pokus A · {d.experiments?.A ? 'zabilježen' : 'prazan'} · Pokus B ·{' '}
            {d.experiments?.B ? 'zabilježen' : 'prazan'}
            {!readOnly && calibrationCapture?.hint && <span> · {calibrationCapture.hint}</span>}
          </p>
          {evidence && (['A','B'] as const).map(slot=>{
            if(!d.experiments?.[slot])return null;
            const frames=evidence.read(d,slot);
            return <details key={slot}><summary>Spremljeni pokus {slot} · {evidence.label}</summary>
              {frames.length ? <ResultTable frames={frames} caption={evidence.caption+' u pokusu '+slot} columns={evidence.columns} row={evidence.row}/> :
                <p>U ovom zapisu sačuvani su ulazi i program. Za novu tablicu ponovi i zabilježi pokus.</p>}</details>;
          })}
        </>}
        <details>
          <summary>Kriteriji za 10 bodova u školskoj dodjeli</summary>
          {unit.id==='I3.4' && <p><strong>Posebno pravilo za I3.4.</strong> U ovoj vježbi opći uvjet o različitim ulazima i ishodima ne vrijedi.
            Nakon ponovnog otvaranja baze ponovi isti upit bez promjene podataka. Boduje se podudaranje rezultata A i B.</p>}
          {unit.id==='Z6.2' && <p>Automatska provjera obuhvaća pretvorbu očitanja u postotak vlage.
            Za nastavnikov pregled izdvoji i prvo uključenje alarma za svaki prag te objasni što se događa pri jednakosti.</p>}
          <ul>
            {criteriaFor(unit.id,rubricVersion).map((c) => (
              <li key={c.id}>
                {c.description} <strong>({c.maxPoints} b.)</strong>
              </li>
            ))}
          </ul>
        </details>
      </section>}
      <section className="g4-panel">
        <h2 id="g4-zapisnik" tabIndex={-1}>Zapisnik učenika</h2>
        <label>
          {temperatureLesson || evidence || isRestStation(d.unit) ? 'Opažanja i zaključak' : 'Predviđanje, opažanja i zaključak'}
          <textarea
            disabled={readOnly}
            value={d.note}
            onChange={(e) => change({ note: e.target.value })}
            placeholder="Koji si podatak promijenio? Što si očekivao i što se dogodilo?"
          />
        </label>
        <div className="g4-actions">
          <button
            onClick={() =>
              download(
                base + '-zapisnik.docx',
                report(d, unit),
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
              )
            }
          >
            Preuzmi Word zapisnik
          </button>
          <button onClick={() => download(base + '.json', jsonDraft(d), 'application/json')}>
            Izvezi rad (JSON)
          </button>
        </div>
        <details>
          <summary>Uvezi ranije spremljen rad</summary>
          <p>
            Uvezeni rad zamjenjuje trenutni sadržaj ove vježbe. Postojeći rad možeš prethodno izvesti kao
            JSON.
          </p>
          <input
            type="file"
            accept=".json,application/json"
            aria-label="Uvezi rad"
            disabled={busy || readOnly}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              void run(async () => {
                if (f.size > 8000000) throw Error('Prevelika datoteka.');
                const imported = importDraft(await f.text(), path, unit.id);
                await adopt({...imported,attachments:imported.attachments,bytes:imported.bytes,experiments:imported.experiments});
                await flush();
                if (!blocked.current) setReload((n) => n + 1);
              });
            }}
          />
        </details>
        <p role="status">{save}</p>
        {blocked.current && (
          <button
            onClick={() => {
              pending.current = undefined;
              setReload((n) => n + 1);
            }}
          >
            Učitaj spremljenu reviziju
          </button>
        )}
      </section>
      {lesson&&!context&&<section id="g4-predaja" tabIndex={-1} className="g4-panel"><Submission scope={archiveScope} title={unit.title} id={unit.id} disabled={busy} collect={async()=>{
        await flush();if(blocked.current)throw Error('Spremanje radne inačice nije uspjelo. Izvezi JSON.');
        const current=latest.current!,name=unit.id+'.json';
        const files:Record<string,Uint8Array>={[name]:strToU8(jsonDraft(current)),'Zapisnik.docx':report(current,unit)};
        for(const f of current.attachments??[])files['prilozi/'+f.name]=Uint8Array.from(atob(f.data),c=>c.charCodeAt(0));
        return {files,expected:[name],starts:current.origin?{[name]:current.origin+'.json'}:undefined};
      }}/></section>}
      {schoolState && (
        <SchoolControls
          draft={d}
          state={schoolState}
          onState={setSchoolState}
          onRemote={(remote) => {
            latest.current = remote;
            setDraft(remote);
            pending.current = remote;
            void flush().then(() => setReload((n) => n + 1));
          }}
          run={run}
          busy={busy}
        />
      )}
      <nav className="g4-nav">
        {lesson&&position>0&&<a href={fourthUrl(path,schedule[position-1])}>← {schedule[position-1].id} · {schedule[position-1].title}</a>}
        {lesson&&position<schedule.length-1&&<a href={fourthUrl(path,schedule[position+1])}>{schedule[position+1].id} · {schedule[position+1].title} →</a>}
        {!lesson&&idx > 0 && (
          <a href={pathUrl(path, order[idx - 1].id)}>
            ← {order[idx - 1].id} · {order[idx - 1].title}
          </a>
        )}
        {path === 'us2' && unit.id === 'U3' ? (
          <a href="?plc=PLC01&povratak=us2">PLC01 · Panel i ciklus →</a>
        ) : (
          !lesson&&idx < order.length - 1 && (
            <a href={pathUrl(path, order[idx + 1].id)}>
              {order[idx + 1].id} · {order[idx + 1].title} →
            </a>
          )
        )}
      </nav>
    </article>
  );
}
// Old physical exercises are not runnable. Read-only access keeps existing local
// submissions and teacher review snapshots available without asking for equipment.
function ArchivedBench({path,unit}:{path:PathId;unit:Unit}) {
  const [record,setRecord]=useState<{revision:number;draft:Draft}>();
  const [rows,setRows]=useState<Awaited<ReturnType<typeof versions>>>([]);
  const [error,setError]=useState('');
  const scope=['osobni',path,unit.id].join('/');
  useEffect(()=>{
    let live=true;
    Promise.all([readDraft(path,unit.id),versions(scope)]).then(([r,v])=>{
      if(live){setRecord(r);setRows(v);}
    }).catch(e=>{if(live)setError(String(e));});
    return ()=>{live=false;};
  },[path,unit.id,scope]);
  return <section className="g4-panel">
    <h2>Arhiva prethodnog rada</h2>
    <p>Ova vježba više nije dostupna za izvođenje. Labos koristi isključivo simulatore.</p>
    {record && record.revision>0 && <><BenchSummary d={record.draft}/>
      <button onClick={()=>download(unit.id+'.json',jsonDraft(record.draft),'application/json')}>Preuzmi prethodno spremljeni rad</button></>}
    {rows.map((r,i)=><p key={r.key}><button onClick={async()=>{try{download(unit.id+'-v'+(rows.length-i)+'.zip',await savedVersion(scope,r.key),'application/zip');}catch(e){setError(String(e));}}}>Preuzmi inačicu {rows.length-i}</button></p>)}
    {record?.revision===0&&!rows.length&&<p>Nema prethodno spremljenih lokalnih radova.</p>}
    {error&&<p role="alert">{error}</p>}
  </section>;
}
export default function Grade4Workspace() {
  useOffline();
  const params = new URLSearchParams(location.search),
    path = params.get('putanja'),
    id = params.get('vjezba');
  if (path !== 'iot2' && path !== 'us2')
    return (
      <main className="g4">
        <p>Odaberi nastavnu putanju.</p>
        <a href="?izbornik=putanje">Nastavne putanje</a>
      </main>
    );
  const unit = id ? pathUnit(path,id) : undefined;
  if(unit && fourthLesson(path,unit.id)?.kind==='postaja') return <main className="g4">
    <nav className="g4-nav"><a href={pathUrl(path)}>← {pathNames[path]}</a></nav>
    <h1>Arhivirana vježba · {unit.id}</h1>
    {params.has('snimka4') ? <SchoolOpening path={path} unit={unit} assignment={null} copy={params.get('snimka4')}
      open={context=><section className="g4-panel"><h2>Arhivska snimka · samo za pregled</h2><BenchSummary d={context.initial}/></section>}/>
      : <ArchivedBench path={path} unit={unit}/>}
  </main>;
  return (
    <main className="g4">
      {unit ? (
        params.has('schoolAssignment') || params.has('snimka4') ? (
          <SchoolOpening
            path={path}
            unit={unit}
            assignment={params.get('schoolAssignment')}
            copy={params.get('snimka4')}
            open={(context) => <StudentWork path={path} unit={unit} context={context} />}
          />
        ) : (
          <StudentWork path={path} unit={unit} />
        )
      ) : (
        <>
          <nav className="g4-nav">
            <a href="?izbornik=putanje">← Nastavne putanje</a>
          </nav>
          {id && <p role="alert">Odabrana vježba ne pripada ovoj putanji.</p>}
          <header className="g4-heading">
            <span>Nastavne putanje · 4. razred</span>
            <h1>{pathNames[path]}</h1>
            <p>
              {path === 'iot2'
                ? 'Od dodirnog i govornog sučelja plastenika do vlastitog web API-ja i trajne baze mjerenja.'
                : 'Od upravljanja ulazima i rada na PLC panelu do sigurnog prototipa rasvjete.'}
            </p>
          </header>
          <FourthPlan key={path} path={path}/>
          <details>
            <summary>Izvorne teme i izborni PLC pokusi</summary>
            <p>{path === 'iot2' ? '20 izvornih tema · dodatni simulacijski pokusi' :
              '15 izvornih tema i PLC simulator'}</p>
            <Catalog path={path} />
          </details>
        </>
      )}
    </main>
  );
}
