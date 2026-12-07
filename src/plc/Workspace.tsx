import { CycleReader, PackingLab } from './WorksheetTraces';
import { PlcContext } from '../grade4/context/PlcScene';
import {worksheetFor} from '../radni-listovi/catalog';
import {simulatorYear,fourthUrl} from '../putanje/plan';
import { useEffect, useMemo, useRef, useState } from 'react';
import { download } from '../project/archive';
import { useOffline } from '../platform/offline';
import { course, diagnostics, exerciseById, type ExerciseId } from './course';
import { planFor } from './lessonPlan';
import { referenceProgram, referenceWires } from './exercises';
import { blankProject, parsePlcProject, plcUrl, readProjectText, type Project } from './project';
import {
  devices,
  electrical,
  emptyControls,
  inputs,
  lamps,
  outputs,
  type Controls,
  type Device,
} from './panel';
import { compile, type Language } from './program';
import { initialScan, replay, scanMs, step, traceRow, type Event, type Scan, type Trace } from './runtime';
import { BlockEditor, LadderEditor } from './Diagrams';
import PanelDrawing from './PanelDrawing';
import R5Preview from './R5Preview';
import { r5ExerciseIds, readVersionedPlcProject } from './adapters/versioned-project';
import Pilot, { pilotUrl } from './PilotWorkspace';
import { loadDraft, saveDraft } from './drafts';
import { grade } from './check';
import { evidenceDocx, traceCsv } from './evidence';
import DetachedTde, { Tde, type TdeFrame } from './Tde';
import { isPushbutton, pressEvents, released, tdeKeys, type Pushbutton } from './inputs';
import { SchoolEntry, SchoolDelivery } from './SchoolPanel';
import type { SchoolPanelState } from './school';
import './plc.css';

interface Session {
  scan: Scan;
  controls: Controls;
  events: Event[];
  trace: Trace[];
}
const fresh = (): Session => ({ scan: initialScan(), controls: emptyControls(), events: [], trace: [] });
function restore(p: Project): Session {
  if (!p.events.length) return fresh();
  const restored = replay(compile(p.program, p.language), p.wires, p.events);
  return { ...restored, controls: released(p.events.at(-1)!.controls), events: structuredClone(p.events) };
}
export default function PlcEntry() {
  const params = new URLSearchParams(location.search);
  const previewId = r5ExerciseIds.find(id => id === params.get('plc'));
  if (params.get('r5Preview') === '1' && previewId && !params.has('schoolAssignment') &&
      !params.has('plcTde') && !params.has('pilot')) {
    const copy=params.get('plcSnimka');
    if(copy) {
      try {
        const p=readVersionedPlcProject(sessionStorage.getItem('plc-r5-snimka/'+copy)??'null');
        if(p.model!=='PLC-700-R5'||p.exercise!==previewId)throw Error('Snimka ne pripada R5 panelu.');
        return <R5Preview initial={p.exercise} language={p.language} starting={p} detachedCopy/>;
      } catch(e) { return <main className="plc-loading"><h1>R5 snimka</h1><p role="alert">{(e as Error).message}</p></main>; }
    }
    return <R5Preview initial={previewId} language={params.get('jezik') === 'FBD' ? 'FBD' : 'LAD'} />;
  }
  return <LegacyPlcEntry />;
}
function LegacyPlcEntry() {
  useOffline();
  const params = new URLSearchParams(location.search),
    id = exerciseById(params.get('plc'))?.id ?? 'PLC01';
  const token = params.get('plcTde'),
    choice = params.get('jezik');
  const assignment = params.get('schoolAssignment');
  const pilot = params.get('pilot') === '1';
  const [opening, setOpening] = useState<{ p: Project; rev: number; error?: string }>(),
    [failed, setFailed] = useState('');
  const copy = params.get('plcSnimka');
  const example = params.get('plcOgled') === '1' && !copy;
  const key = copy ? 'pregled/snimka/' + copy : 'osobni/' + id;
  useEffect(() => {
    if (token || assignment || pilot || example) return;
    let live = true;
    void loadDraft(key)
      .then((row) => {
        const p =
          row?.project ??
          (copy ? readProjectText(sessionStorage.getItem('plc-snimka/' + copy) ?? 'null') : blankProject(id));
        if ((choice === 'LAD' || choice === 'FBD') && p.language !== choice) {
          p.language = choice;
          p.events = [];
          delete p.series;
        }
        if (live) setOpening({ p, rev: row?.revision ?? 0 });
      })
      .catch((e) => {
        if (live) setFailed((e as Error).message || 'Lokalna pohrana nije dostupna.');
      });
    return () => {
      live = false;
    };
  }, [key, token, assignment, pilot, example, id, copy, choice]);
  if (token) return <DetachedTde token={token} />;
  if (assignment) return <SchoolEntry id={Number(assignment)} />;
  if (pilot) return <Pilot initial={id} language={choice === 'FBD' ? 'FBD' : 'LAD'} />;
  if (example) {
    const p = blankProject(id, choice === 'FBD' ? 'FBD' : 'LAD');
    p.wires = referenceWires(id);
    p.program = referenceProgram(id);
    return <Workspace starting={p} draftKey="" revision={0} example />;
  }
  if (!opening)
    return (
      <main className="plc-loading">
        <h1>PLC panel R4</h1>
        {failed ? (
          <>
            <p role="alert">{failed}</p>
            <button onClick={() => setOpening({ p: blankProject(id), rev: 0, error: failed })}>
              Otvori privremeni pokus
            </button>
          </>
        ) : (
          <p>Otvaranje panela…</p>
        )}
      </main>
    );
  return (
    <Workspace draftKey={key} starting={opening.p} revision={opening.rev} initialError={opening.error} />
  );
}
export function Workspace({
  draftKey,
  starting,
  revision,
  initialError,
  school,
  example = false,
}: {
  draftKey: string;
  starting: Project;
  revision: number;
  initialError?: string;
  school?: SchoolPanelState;
  example?: boolean;
}) {
  const [schoolState, setSchoolState] = useState(school);
  const [project, setProject] = useState(starting),
    projectRef = useRef(starting),
    version = useRef(revision);
  const [session, setSession] = useState(() => example ? { ...fresh(), controls: { power: true } } : restore(starting)),
    sessionRef = useRef(session);
  const queue = useRef(Promise.resolve()),
    saveError = useRef(initialError ?? '');
  const [saved, setSaved] = useState(
    example ? 'Ogledni pokus' : initialError ? 'Privremeni pokus' : revision ? 'Spremljen na uređaju' : 'Novi pokus',
  );
  const [notice, setNotice] = useState(initialError ?? ''),
    [running, setRunning] = useState(example),
    [tab, setTab] = useState<'panel' | 'program' | 'dokazi'>('panel');
  const runningRef = useRef(example);
  const samples = useRef<Controls[]>([]);
  const held = useRef(new Map<Pushbutton, Set<string>>());
  const [result, setResult] = useState<ReturnType<typeof grade>>(),
    [prior, setPrior] = useState<Project[]>([]);
  const diagram = useRef<HTMLDivElement>(null),
    tdeDetails = useRef<HTMLDetailsElement>(null),
    importFile = useRef<HTMLInputElement>(null),
    tde = useRef<Window | null>(null);
  const instance = useRef(crypto.randomUUID());
  const tdePort = useRef<MessagePort | null>(null);
  const lesson = exerciseById(project.exercise)!;
  const plan = useMemo(() => planFor(project.exercise), [project.exercise]);
  const diagnostic = diagnostics[project.exercise];
  const compiled = useMemo(() => {
    try {
      return { code: compile(project.program, project.language), error: '' };
    } catch (e) {
      return { code: undefined, error: (e as Error).message };
    }
  }, [project.program, project.language]);
  const currentPanel = electrical(
    project.wires,
    session.controls,
    session.scan.image.bits,
    session.scan.panel,
    session.controls.power ? session.scan.trip : '',
  );
  function updateSession(next: Session) {
    sessionRef.current = next;
    setSession(next);
  }
  function persist(next: Project) {
    projectRef.current = next;
    setProject(next);
    if (example) return;
    if (saveError.current) {
      setSaved('Lokalna kopija nije spremljena');
      return;
    }
    setSaved('Spremanje…');
    queue.current = queue.current.then(async () => {
      if (saveError.current) return;
      try {
        version.current = await saveDraft(draftKey, next, version.current);
        if (projectRef.current === next) setSaved('Spremljen na uređaju');
      } catch (e) {
        saveError.current = (e as Error).message;
        setSaved('Lokalna kopija nije spremljena');
        setNotice(saveError.current);
      }
    });
  }
  function replace(next: Project, reset = true, undo = true) {
    try {
      parsePlcProject(next);
    } catch (e) {
      setNotice((e as Error).message);
      return;
    }
    if (next.language !== projectRef.current.language) {
      const url = new URL(location.href);
      url.searchParams.set('jezik', next.language);
      history.replaceState(history.state, '', url);
    }
    if (undo) setPrior((all) => [...all.slice(-11), projectRef.current]);
    if (reset) {
      run(false);
      held.current.clear();
      updateSession(restore(next));
    }
    setResult(undefined);
    persist(next);
  }
  function edit(patch: Partial<Project>) {
    if (schoolState?.locked || schoolState?.pending?.finish) return;
    const next = { ...projectRef.current, ...patch, events: [] };
    delete next.series;
    replace(next);
  }
  function run(on: boolean) {
    samples.current = [];
    runningRef.current = on;
    setRunning(on);
  }
  function setLevel(key: Device | 'power', on: boolean) {
    const old = sessionRef.current;
    if (!!old.controls[key] === on) return;
    const controls = { ...old.controls, [key]: on };
    // Sample both edges of a short tap without advancing timers on input events.
    if (runningRef.current) samples.current.push(controls);
    updateSession({ ...old, controls });
  }
  function control(key: Device | 'power') {
    setLevel(key, !sessionRef.current.controls[key]);
  }
  function press(key: Pushbutton, source: string, down: boolean) {
    const owners = held.current.get(key) ?? new Set<string>();
    if (down) owners.add(source);
    else owners.delete(source);
    if (owners.size) held.current.set(key, owners);
    else held.current.delete(key);
    setLevel(key, owners.size > 0);
  }
  function releaseSources(remote: boolean) {
    for (const [key, owners] of held.current) {
      for (const owner of owners) {
        if (owner !== 'step' && owner.startsWith('remote/') === remote) press(key, owner, false);
      }
    }
  }
  function resetRun(start: boolean) {
    held.current.clear();
    updateSession({ ...fresh(), controls: { power: start } });
    run(start);
  }
  function cycle() {
    if (tde.current?.closed) {
      releaseSources(true);
      tdePort.current?.close();
      tdePort.current = null;
      tde.current = null;
    }
    if (!compiled.code) {
      setNotice(compiled.error);
      run(false);
      return;
    }
    const old = sessionRef.current;
    if (old.scan.index >= 3600) {
      setNotice('Dosegnuto je 3600 ciklusa. Spremi pokus i započni novo mjerenje.');
      run(false);
      return;
    }
    const sampled = samples.current.shift() ?? old.controls;
    const previous = old.events.at(-1);
    const same =
      previous &&
      ['power', ...devices].every(
        (k) => !!previous.controls[k as keyof Controls] === !!sampled[k as keyof Controls],
      );
    if (!same && old.events.length >= 2400) {
      run(false);
      setNotice('Zapis je pun. Spremi pokus.');
      return;
    }
    const scan = step(old.scan, compiled.code, projectRef.current.wires, sampled);
    const events = same
      ? [...old.events.slice(0, -1), { controls: previous.controls, cycles: previous.cycles + 1 }]
      : [...old.events, { controls: sampled, cycles: 1 }];
    updateSession({ ...old, scan, events, trace: [...old.trace, traceRow(scan)] });
  }
  useEffect(() => {
    if (!running) return;
    const id = setInterval(cycle, scanMs);
    return () => clearInterval(id);
  }, [running, compiled]);
  const frame = (): TdeFrame => ({
    time: sessionRef.current.scan.time,
    controls: sessionRef.current.controls,
    count: sessionRef.current.scan.image.count,
    messages: sessionRef.current.scan.image.messages,
  });
  const publish = () => {
    tdePort.current?.postMessage(frame());
  };
  useEffect(publish, [session]);
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (
        e.origin !== location.origin ||
        !tde.current ||
        e.source !== tde.current ||
        e.data?.token !== instance.current
      )
        return;
      if (e.data.type !== 'plc-hello' || !e.ports[0]) return;
      releaseSources(true);
      tdePort.current?.close();
      tdePort.current = e.ports[0];
      tdePort.current.onmessage = ({ data }) => {
        if (data?.type === 'release') releaseSources(true);
        if (data?.type === 'key' && tdeKeys.includes(data.key) && typeof data.source === 'string' && typeof data.down === 'boolean') {
          press(data.key, 'remote/' + data.source, data.down);
        }
      };
      publish();
    }
    const releaseLocal = () => releaseSources(false);
    const onVisibility = () => { if (document.hidden) releaseLocal(); };
    window.addEventListener('blur', releaseLocal);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('blur', releaseLocal);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('message', onMessage);
      tdePort.current?.close();
    };
  }, []);
  function openTde() {
    if (tde.current && !tde.current.closed) { tde.current.focus(); return; }
    releaseSources(true);
    const url = plcUrl(project.exercise);
    url.searchParams.set('plcTde', instance.current);
    tde.current = window.open(url, 'plc-' + instance.current);
    if (!tde.current) setNotice('Preglednik je blokirao novu karticu. TDE je dostupan i na panelu.');
  }
  function capture(kind?: 'normal' | 'interrupted') {
    const next = { ...projectRef.current, events: structuredClone(sessionRef.current.events) };
    if (kind) next.series = { ...next.series, [kind]: next.events };
    replace(next, false, false);
    setNotice('Spremljen pokus s ' + sessionRef.current.scan.index + ' ciklusa.');
  }
  const exportJson = () =>
    download(
      project.exercise + '-' + project.language + '-R4.json',
      JSON.stringify({ ...projectRef.current, events: sessionRef.current.events }, null, 2),
      'application/json',
    );
  const snapshot = () => ({ ...projectRef.current, events: structuredClone(sessionRef.current.events) });
  async function leave(id?: ExerciseId) {
    run(false);
    if (sessionRef.current.events.length)
      persist({ ...projectRef.current, events: structuredClone(sessionRef.current.events) });
    await queue.current;
    if (saveError.current && !window.confirm('Lokalna kopija nije spremljena. Izaći iz pokusa?')) return;
    const url = plcUrl(id, example ? project.language : undefined, example);
    if (!id) url.search = '';
    location.assign(url);
  }
  const answer = (patch: Partial<Project['prediction']>) =>
    replace(
      { ...projectRef.current, prediction: { ...projectRef.current.prediction, ...patch } },
      false,
      false,
    );
  const trace = session.trace,
    coils = session.scan.image.bits;
  const name = (id: Device) =>
    (
      ({
        LS: 'LS · prisutna kutija',
        B1: 'B1 · metalna meta',
        SW1: 'SW1 · način rada',
        SW2: 'SW2 · sklopka',
      }) as Partial<Record<Device, string>>
    )[id] ?? id;
  const delivery = schoolState && (
    <SchoolDelivery
      state={schoolState}
      update={setSchoolState}
      snapshot={snapshot}
      accept={(p) => replace(p)}
    />
  );
  if (schoolState?.locked || schoolState?.pending?.finish) return <main className="plc-app">{delivery}</main>;
  return (
    <main className="plc-app">
      <header className="plc-top">
        {document.documentElement.dataset.plcStandalone !== 'true' && (
          <button onClick={() => void leave()}>← Labos</button>
        )}
        <strong>
          PLC panel <span>R4</span>
        </strong>
        <span className="plc-save" role="status">
          {saved}
        </span>
        <button onClick={exportJson}>Izvezi JSON</button>
        <button onClick={() => importFile.current?.click()}>Uvezi pokus</button>
        <input
          ref={importFile}
          hidden
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            try {
              if (file.size > 512 * 1024) throw Error('Datoteka prelazi 512 KiB.');
              const p = readProjectText(await file.text());
              if (p.exercise !== project.exercise)
                throw Error('Otvori vježbu ' + p.exercise + ' pa uvezi taj pokus.');
              if (
                schoolState &&
                schoolState.target !== 'plc-choice' &&
                schoolState.target !== 'plc-' + p.language.toLowerCase()
              )
                throw Error('Jezik pokusa mora odgovarati ovoj dodjeli.');
              replace(p);
              setNotice('Pokus je učitan.');
            } catch (e) {
              setNotice((e as Error).message);
            }
          }}
        />
      </header>
      <section className="plc-course">
        <div>
          <label>
            Vježba
            <select
              disabled={!!schoolState}
              value={project.exercise}
              onChange={(e) => void leave(e.target.value as ExerciseId)}
            >
              {course.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id} · {c.title}
                </option>
              ))}
            </select>
          </label>
          <div className="plc-languages" aria-label="Programski jezik">
            {(['LAD', 'FBD'] as const).map((lang) => (
              <button
                key={lang}
                disabled={
                  !!schoolState &&
                  schoolState.target !== 'plc-choice' &&
                  schoolState.target !== 'plc-' + lang.toLowerCase()
                }
                aria-pressed={project.language === lang}
                onClick={() => {
                  if (project.language === lang) return;
                  edit({ language: lang });
                  if (example) {
                    try { compile(projectRef.current.program, lang); resetRun(true); } catch { /* The editor displays the invalid diagram. */ }
                  }
                }}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>
        {new URLSearchParams(location.search).get('povratak')==='us2' && <nav aria-label="Putanja US 2"><a href="?putanja=us2">← Ugradbeni sustavi 2</a>{(()=>{const year=simulatorYear('us2'),i=year.findIndex(l=>l.id===project.exercise);return i>=0&&year[i+1]?<> · <a href={fourthUrl('us2',year[i+1])}>Nastavi na {year[i+1].id} →</a></>:null;})()}</nav>}
        <p className="plc-lesson-meta">Vježba {plan.number} · {plan.minutes} min (2 × 45 min)</p>
        <h1>{lesson.title}</h1>
        <p>{lesson.goal}</p>
        <details className="plc-work-plan">
          <summary>{plan.parts.length === 1 ? 'Plan rada · cjelovit zadatak' : 'Plan rada · ' + plan.parts.map((part) => part.label).join(' · ')}</summary>
          <ol aria-label="Plan rada">
            {plan.parts.map((part) => (
              <li key={part.label}>
                <h3>{part.label} · {part.title} <small>{part.minutes} min</small></h3>
                <p>{part.activity}</p>
                <p className="plc-plan-evidence"><strong>Za zapisnik</strong>{part.evidence}</p>
              </li>
            ))}
          </ol>
          <p className="plc-hint">Cijelu vježbu radiš u jednom projektu. Prije pokusa s kvarom ili izmjenom odaberi „Izvezi JSON”. Izvorni spoj, program i trag kasnije možeš vratiti gumbom „Uvezi pokus”.</p>
          {project.exercise === 'PLC10' && (
            <button onClick={() => download('PLC10-radni-predlozak.json', JSON.stringify(blankProject('PLC10', project.language)), 'application/json')}>
              Preuzmi nedovršeni radni predložak
            </button>
          )}
        </details>
        {!schoolState && (example ? (
          <p className="plc-example-note">Ogledni pokus radi s pripremljenim spojem i programom. <a href={plcUrl(project.exercise, project.language).href}>Otvori vlastitu vježbu</a></p>
        ) : (
          <a className="plc-example-link" href={plcUrl(project.exercise, project.language, true).href} target="_blank" rel="noopener">Pokreni ogledni pokus ↗</a>
        ))}
        <details>
          <summary>Uputa za vježbu i ogledni primjer</summary>
          <p>{lesson.concept}</p>
          <p>{lesson.task}</p><p><strong>Dokaz za predaju</strong> {worksheetFor('plc-r4/'+project.exercise)!.proof}</p>
          <table className="plc-table">
            <caption>Ogledni spoj · {referenceWires(project.exercise).length} vodova</caption>
            <thead>
              <tr>
                <th>Od</th>
                <th>Do</th>
              </tr>
            </thead>
            <tbody>
              {referenceWires(project.exercise).map(([a, b]) => (
                <tr key={a + b}>
                  <td>{a}</td>
                  <td>{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {project.exercise === 'PLC02' && (
            <p>
              Uključi S0, pritisni START, otpusti START, pritisni STOP, zatim drži oba tipkala. Otpusti STOP
              uz pritisnut START. Promatraj Q1 i H1 nakon svake promjene.
            </p>
          )}
          {!schoolState && (
            <div className="plc-actions">
              <button
                disabled={session.controls.power}
                onClick={() => edit({ wires: referenceWires(project.exercise) })}
              >
                Postavi ogledni spoj
              </button>
              <button onClick={() => edit({ program: referenceProgram(project.exercise) })}>
                Učitaj ogledne dijagrame
              </button>
            </div>
          )}
        </details>
        {!schoolState && (
          <a
            className="plc-pilot-link"
            href={pilotUrl(project.exercise, project.language).href}
            target="_blank"
            rel="noopener"
          >
            Usporedni pokusi i zapisnik za postaju P01 ↗
          </a>
        )}
      </section>
      <PlcContext id={project.exercise} power={session.controls.power} loads={currentPanel.loads}
        inputs={currentPanel.inputs} outputs={session.scan.image.bits} count={session.scan.image.count} ms={session.scan.time}>
        <div className="scene-actions"><button type="button" aria-pressed={session.controls.power} onClick={() => control('power')}>
          {session.controls.power ? 'Isključi napajanje prizora' : 'Uključi napajanje prizora'}</button>
          {(project.exercise === 'PLC10' ? ['SW1','LS','START','B1'] as const : ['PLC01','PLC02'].includes(project.exercise) ? ['START','STOP'] as const : ['S1','S2'] as const).map(key => {
            if (!isPushbutton(key)) return <button type="button" key={key} disabled={!session.controls.power} aria-pressed={!!session.controls[key]} onClick={() => control(key)}>{name(key)} u prizoru</button>;
            return running ? <button type="button" key={key} disabled={!session.controls.power} aria-pressed={!!session.controls[key]} {...pressEvents(key,'scene',press)}>{key} u prizoru</button>
              : <button type="button" key={key} disabled={!session.controls.power} aria-pressed={!!session.controls[key]} onClick={() => press(key,'step',!held.current.get(key)?.has('step'))}>{session.controls[key] ? 'Otpusti' : 'Zadrži'} {key} u prizoru</button>;
          })}
          <button type="button" disabled={!session.controls.power || running || !compiled.code} onClick={cycle}>Izvedi ciklus u prizoru</button>
        </div>
      </PlcContext>
      <nav className="plc-mobile-tabs" aria-label="Prikaz radnog prostora">
        {(['panel', 'program', 'dokazi'] as const).map((id) => (
          <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {{ panel: 'Panel', program: 'Program', dokazi: 'Trag i provjera' }[id]}
          </button>
        ))}
      </nav>
      <div className="plc-toolbar" id="plc-pokus" tabIndex={-1}>
        <button className="plc-power" aria-pressed={session.controls.power} onClick={() => control('power')}>
          S0 · {session.controls.power ? 'I' : '0'}
        </button>
        <button disabled={running || !compiled.code} onClick={cycle}>
          Jedan ciklus
        </button>
        <button disabled={!compiled.code} onClick={() => {
          for (const [key, owners] of held.current) if (owners.has('step')) press(key, 'step', false);
          run(!running);
        }}>
          {running ? 'Pauziraj' : 'Pokreni'}
        </button>
        <button
          onClick={() => {
            const start = example && !!compiled.code;
            resetRun(start);
            setNotice(start ? 'Ogledni pokus ponovno je pokrenut.' : 'Novi pokus počinje s ugašenom radnom granom.');
          }}
        >
          Ponovi od početka
        </button>
        <button disabled={!session.scan.index} onClick={() => capture()}>
          Spremi pokus
        </button>
        <span>
          Ciklus <b>{session.scan.index}</b> · {session.scan.time} ms
        </span>
      </div>
      <p className="plc-run-hint">{!project.wires.length ? 'Za pokus spoji vodove i dovrši program.' : !compiled.code ? 'Dovrši program u uređivaču kako bi mogao pokrenuti cikluse.' : !session.controls.power ? 'Uključi S0 za napajanje radne grane.' : !running ? 'Simulacija je pauzirana. Pokreni je ili izvedi jedan ciklus.' : 'Simulacija radi. Pritisni tipkalo na crtežu i prati ulaze, izlaze i žaruljice.'}</p>
      {notice && (
        <div className="plc-notice" role="status">
          {notice}
          <button aria-label="Zatvori obavijest" onClick={() => setNotice('')}>
            ×
          </button>
        </div>
      )}
      {currentPanel.fault && (
        <p className="plc-fault" role="alert">
          {currentPanel.fault}
        </p>
      )}
      <div className={'plc-columns plc-view-' + tab}>
        <section className="plc-section plc-board">
          <h2>Panel P01</h2>
          <PanelDrawing
            wires={project.wires}
            controls={session.controls}
            running={running}
            panel={currentPanel}
            frame={frame()}
            press={press}
            enlarge={() => {
              const details = tdeDetails.current;
              if (!details) return;
              details.open = true;
              details.querySelector('summary')?.focus({ preventScroll: true });
              details.scrollIntoView({ block: 'center' });
            }}
            operate={control}
            change={(wires) => edit({ wires })}
            notice={setNotice}
          />
          <h3>Upravljanje</h3>
          <div className="plc-switches">
            {devices.slice(0, 8).map((k) => {
              if (!isPushbutton(k)) return <button key={k} aria-pressed={!!session.controls[k]} onClick={() => control(k)}>{name(k)}</button>;
              return running ? (
                <button key={k} className="plc-momentary" aria-pressed={!!session.controls[k]} {...pressEvents(k, 'controls', press)}>{k}</button>
              ) : (
                <button key={k} aria-pressed={!!session.controls[k]} onClick={() => press(k, 'step', !held.current.get(k)?.has('step'))}>Zadrži {k}</button>
              );
            })}
          </div>
          <p className="plc-hint">
            Tipkalo na crtežu drži prstom, mišem ili razmaknicom. Otpuštanjem se vraća. Sklopke zadržavaju položaj.
            {!running && ' Za ispitivanje po ciklusima odaberi „Zadrži”, zatim „Jedan ciklus”.'}
          </p>
          <div className="plc-signals" aria-label="Stanje ulaza i izlaza">
            {[...inputs, ...outputs, ...lamps, 'R1', 'R2'].map((k) => {
              const v =
                currentPanel.inputs[k] ??
                coils[k] ??
                currentPanel.loads[k as keyof typeof currentPanel.loads] ??
                (k === 'R1' ? currentPanel.relays[0] : k === 'R2' ? currentPanel.relays[1] : false);
              return (
                <span key={k} data-on={!!v} data-signal={k}>
                  {k} <b>{+!!v}</b>
                </span>
              );
            })}
          </div>
          <details ref={tdeDetails} open={project.exercise === 'PLC09' || project.exercise === 'PLC10'}>
            <summary>Tekstni zaslon TDE</summary>
            <Tde frame={frame()} press={press} />
            <button onClick={openTde}>Otvori TDE u novoj kartici</button>
          </details>
        </section>
        <section className="plc-section plc-code">
          <div className="plc-section-head">
            <h2>
              {project.language === 'LAD' ? 'Ljestvičasti dijagram' : 'Funkcijski blokovi'} ·{' '}
              {project.language}
            </h2>
            <button
              disabled={!prior.length}
              onClick={() => {
                const previous = prior.at(-1)!;
                setPrior((a) => a.slice(0, -1));
                replace(previous, true, false);
              }}
            >
              Poništi izmjenu
            </button>
          </div>
          <div ref={diagram}>
            {project.language === 'LAD' ? (
              <LadderEditor
                value={project.program.lad}
                values={session.scan.image.values}
                change={(lad) => edit({ program: { ...project.program, lad } })}
              />
            ) : (
              <BlockEditor
                value={project.program.fbd}
                values={session.scan.image.values}
                change={(fbd) => edit({ program: { ...project.program, fbd } })}
              />
            )}
          </div>
          {compiled.error && (
            <p className="plc-warning" role="status">
              {compiled.error}
            </p>
          )}
        </section>
        <section className="plc-section plc-evidence">
          <h2>Vremenski trag i provjera</h2>
          {(project.exercise === 'PLC01' || project.exercise === 'PLC10') && <CycleReader trace={trace} events={session.events} packing={project.exercise === 'PLC10'}/>}
          {project.exercise === 'PLC10' && <PackingLab saved={project.packing}
            change={packing=>replace({...projectRef.current,events:structuredClone(sessionRef.current.events),packing},false,false)}/>}
          {project.exercise === 'PLC10' && (
            <div className="plc-actions">
              {(['normal', 'interrupted'] as const).map((kind) => (
                <div key={kind}>
                  <button disabled={!session.scan.index} onClick={() => capture(kind)}>
                    {kind === 'normal' ? 'Spremi urednu seriju' : 'Spremi prekinutu seriju'}
                  </button>
                  {project.series?.[kind] && (
                    <button
                      onClick={() => replace({ ...projectRef.current, events: project.series![kind]! })}
                    >
                      Otvori trag · {kind === 'normal' ? 'uredna' : 'prekinuta'} (
                      {project.series[kind]!.reduce((n, e) => n + e.cycles, 0)})
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <details open={!!trace.length}>
            <summary>Posljednji ciklusi ({trace.length})</summary>
            <div className="plc-trace">
              <table className="plc-table">
                <thead>
                  <tr>
                    {['Ciklus', 'ms', 'I1–I8', 'Q1–Q4', 'H1/H2/H3/BZ', 'Broj'].map((t) => (
                      <th key={t}>{t}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {trace.slice(-12).map((r) => (
                    <tr key={r.cycle}>
                      <td>{r.cycle}</td>
                      <td>{r.ms}</td>
                      <td>{inputs.map((k) => +!!r.inputs[k]).join('')}</td>
                      <td>{outputs.map((k) => +!!r.outputs[k]).join('')}</td>
                      <td>{lamps.map((k) => +!!r.loads[k]).join('')}</td>
                      <td>{r.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <h3>Samostalna izmjena</h3>
          <p>{diagnostic.change}</p>
          <h3>Dijagnostika</h3>
          <p>{diagnostic.task}</p>
          <div className="plc-actions">
            {(['output', 'lamp'] as const).map((k, i) => (
              <label key={k}>
                {i ? 'Trošilo ' + diagnostic.load : 'Izlaz ' + diagnostic.output}
                <select value={project.prediction[k]} onChange={(e) => answer({ [k]: e.target.value })}>
                  <option value="">Odaberi</option>
                  <option value="0">{i ? 'Isključeno' : '0'}</option>
                  <option value="1">{i ? 'Uključeno' : '1'}</option>
                </select>
              </label>
            ))}
            <label>
              Priključnica
              <select
                value={project.prediction.terminal}
                onChange={(e) => answer({ terminal: e.target.value })}
              >
                <option value="">Odaberi</option>
                {diagnostic.options.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="plc-actions">
            <button className="plc-primary" onClick={() => setResult(grade(project))}>
              Provjeri pokus
            </button>
            <button
              disabled={!trace.length}
              onClick={() =>
                download(project.exercise + '-trag.csv', traceCsv(trace), 'text/csv;charset=utf-8')
              }
            >
              Izvezi trag CSV
            </button>
            <button
              onClick={async () => {
                try {
                  const svg = diagram.current?.querySelector('svg');
                  if (!svg) throw Error('Dijagram nije dostupan.');
                  download(
                    project.exercise + '-' + project.language + '.docx',
                    await evidenceDocx(project, trace, svg),
                    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                  );
                } catch (e) {
                  setNotice((e as Error).message);
                }
              }}
            >
              Preuzmi Word
            </button>
          </div>
          {result && (
            <div className="plc-results" aria-live="polite">
              <h3>Probna provjera · {result.score}/10</h3>
              <ol>
                {result.points.map((p, i) => (
                  <li key={i}>
                    <b>{p.passed ? '1/1' : '0/1'}</b> {p.label}
                    {!p.passed && <small>{p.detail}</small>}
                  </li>
                ))}
              </ol>
              {!!result.combined.length && (
                <details>
                  <summary>Program i vlastiti spoj zajedno</summary>
                  {result.combined.map((c) => (
                    <p key={c.label}>
                      {c.label} · {c.passed ? 'prolazi' : c.detail}
                    </p>
                  ))}
                </details>
              )}
            </div>
          )}
        </section>
      </div>
      {delivery}
    </main>
  );
}
