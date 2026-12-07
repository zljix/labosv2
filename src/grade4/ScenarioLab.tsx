import { DoorTimerLab } from './DoorTimerLab';
import {T1Samples} from './T1Samples';
import {P1Workshop} from './P1WorkshopPanel';
import { MicroComparison } from './MicroComparisonPanel';
import { isMicroLesson } from './microComparison';
import { FrameScene } from './context/FrameScene';
import { useLessonScene } from './context/Scene';
import { hasLessonContext, LessonContext } from './LessonContext';
import {usLessons,usScenario} from './usPracticum';
import {isFieldLesson,fieldScenario,replayField,replayLabel} from './fieldLessons';
import {lessonEvidence} from './lessonEvidence';
import {isNetworkLesson,networkScenario,networkReplay,networkColumns,networkRow} from './networkLesson';
import {ResultTable} from './ResultTable';
import {isVoiceLesson} from './voiceLesson';
import {VoiceTable} from './VoiceWorksheet';
import { compareThresholds, isTemperatureGraphLesson, peakDescription, temperatureSamples, recordedTemperature, temperatureRow, temperaturePlot } from './temperatureSamples';
import { capture } from './experiments';
import { criteriaFor } from './rubrics.js';
import { lightTiming, lightResponse, sameLightStimuli } from './lightTiming';
import { useEffect, useRef, useState } from 'react';
import { appAsset } from '../platform/assets';
import { inSandbox } from './sandbox';
import type { Draft } from './drafts';
import { LockAuditWorkshop } from './LockAuditWorkshop';
import {
  defaults,
  evaluateProbes,
  scenarios, temperatureLimits, voiceSynonyms,
  scenarioWorker,
  sequenceInputs,
  type Frame,
  type Inputs,
  type Value,
} from './scenarios';

export type WorkProps = {
  draft: Draft;
  change: (patch: Partial<Draft>) => void;
  run: (task: () => Promise<void>) => void;
  busy: boolean;
};
const show = (v: unknown) => (typeof v === 'object' ? JSON.stringify(v) : String(v ?? '—'));
function Trace({ rows }: { rows: Frame[] }) {
  if (!rows.length) return <p>Trag će se pojaviti nakon prvog koraka.</p>;
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r.output)))];
  return (
    <div className="g4-scroll">
      <table>
        <caption>Trag simulacije · {rows.length} koraka</caption>
        <thead>
          <tr>
            <th>t (ms)</th>
            {keys.map((k) => (
              <th key={k}>{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td>{String(r.input.vrijeme)}</td>
              {keys.map((k) => (
                <td key={k}>{show(r.output[k])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function LightTiming({ frames, label }: { frames: Frame[]; label: string }) {
  const result = lightTiming(frames);
  if (!frames.length) return null;
  if (!result) return <p>Za mjerenje odziva vrati logički izlaz relej i zadaj korake rastućim vremenom.</p>;
  return <section><h3>{label}</h3><p>Broj preklapanja releja: {result.switches}.</p>
    {result.events.length > 0 ? <div className="g4-scroll"><table><caption>Odziv od promjene zahtjeva do promjene releja</caption>
      <thead><tr><th>Zahtjev</th><th>Ulaz (ms)</th><th>Relej (ms)</th><th>Kašnjenje</th></tr></thead>
      <tbody>{result.events.map((event,i) => <tr key={i}><td>{event.on ? 'Uključi' : 'Isključi'}</td>
        <td>{event.inputMs}</td><td>{event.outputMs ?? '—'}</td><td>{lightResponse(event)}</td></tr>)}</tbody>
    </table></div> : <p>Promijeni osvijetljenost, prisutnost ili ručnu naredbu da bi nastao novi zahtjev.</p>}
  </section>;
}
function TemperatureTable({frames, showPeak = false}: {frames: Frame[]; showPeak?: boolean}) {
  return <div className="g4-scroll"><table>
    <caption>Odluke za svaki uzorak</caption>
    <thead><tr>{['Vrijeme (ms)','Očitanje (°C)','Odluka',showPeak ? 'Dosadašnji maksimum (°C)' : 'Razlog'].map(h => <th key={h}>{h}</th>)}</tr></thead>
    <tbody>{frames.map((f,i) => <tr key={i}>{temperatureRow(f,showPeak).map((v,j) => <td key={j}>{v}</td>)}</tr>)}</tbody>
  </table></div>;
}
function Series({ frames }: { frames: Frame[] }) {
  if (!frames.length) return null;
  const {valid: plotted, minT, maxT, lo, hi, x, y} = temperaturePlot(frames);
  return (
    <figure>
      <svg
        className="g4-plot"
        viewBox="0 0 320 126"
        role="img"
        aria-label="Graf temperature u stupnjevima Celzija prema vremenu u milisekundama"
      >
        <path d="M36 15 V90 H302" fill="none" stroke="currentColor" />
        <text x="1" y="23">
          {hi} °C
        </text>
        <text x="2" y="90">
          {lo} °C
        </text>
        {frames.map((f, i) =>
          plotted(f) ? (
            <g key={i}>
              {i > 0 && plotted(frames[i - 1]) && (
                <line
                  x1={x(Number(frames[i - 1].input.vrijeme))}
                  y1={y(frames[i - 1].output.temperatura)}
                  x2={x(Number(f.input.vrijeme))}
                  y2={y(f.output.temperatura)}
                  stroke="currentColor"
                />
              )}
              <circle
                cx={x(Number(f.input.vrijeme))}
                cy={y(f.output.temperatura)}
                r="2.8"
                fill="currentColor"
              />
            </g>
          ) : (
            <text key={i} x={x(Number(f.input.vrijeme)) - 3} y="101">
              ×
            </text>
          ),
        )}
        <text x="32" y="118">
          {minT}
        </text>
        <text x="243" y="118">
          {maxT} ms
        </text>
      </svg>
      <figcaption>Temperatura kroz vrijeme · × odbačen uzorak</figcaption>
    </figure>
  );
}
const clips = [
  ['ukljuci', 'uključi svjetlo'],
  ['iskljuci', 'isključi svjetlo'],
  ['nepoznato', 'otvori prozor'],
] as const;
function Voice({ onText, busy }: { onText: (s: string) => void; busy: boolean }) {
  const currentInput = useRef({onText,busy});
  useEffect(()=>{currentInput.current={onText,busy};},[onText,busy]);
  const recorder = useRef<any>(null),
    [msg, setMsg] = useState('');
  useEffect(
    () => () => {
      const active=recorder.current;
      recorder.current=null;
      active?.abort();
    },
    [],
  );
  const mic = () => {
    if(recorder.current)return;
    const api = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
    if (!api) {
      setMsg('Ovaj preglednik nema prepoznavanje govora. Dostupne su tri lokalne snimke.');
      return;
    }
    const r = new api();
    recorder.current = r;
    r.lang = 'hr-HR';
    r.interimResults = false;
    r.onresult = (e: any) => {
      if(recorder.current!==r || currentInput.current.busy)return;
      const s = String(e.results[0][0].transcript);
      setMsg('Prepoznato: ' + s);
      currentInput.current.onText(s);
    };
    r.onerror = (e: any) =>
      setMsg('Prepoznavanje nije uspjelo (' + e.error + '). Dostupne su lokalne snimke.');
    r.onend = () => {
      recorder.current = null;
    };
    try {
      r.start();
      setMsg('Izgovori naredbu.');
    } catch {
      recorder.current=null;
      setMsg('Mikrofon trenutačno nije dostupan. Upiši prijepis ili odaberi snimku.');
    }
  };
  return (
    <section>
      <h3>Govorni ulaz</h3>
      <p>
        Svaka snimka ima poznati prijepis. Nakon reprodukcije program obrađuje taj prijepis. Mikrofon koristi
        prepoznavanje govora dostupno u pregledniku.
      </p>
      {clips.map(([file, utterance]) => (
        <label key={file}>
          {utterance}
          <audio
            controls
            preload="none"
            src={appAsset('pokusi/putanje4/' + file + '.mp3')}
            onEnded={() => {
              if (!busy) onText(utterance);
            }}
          />
        </label>
      ))}
      <button disabled={busy} onClick={mic}>
        Izgovori u mikrofon
      </button>
      <span role="status">{msg}</span>
    </section>
  );
}
export default function ScenarioLab({ draft: d, change, run, busy }: WorkProps) {
  const target = useLessonScene();
  const sampleLesson = d.unit === 'Z2.2';
  const graphLesson = isTemperatureGraphLesson(d.unit);
  const temperature = sampleLesson || graphLesson;
  const voice = isVoiceLesson(d.unit);
  const network=isNetworkLesson(d.unit);
  const field=isFieldLesson(d.unit)?d.unit:null;
  const evidence=lessonEvidence(d.unit);
  const us=usLessons[d.unit];
  const s = us ? usScenario(d.unit) : field ? fieldScenario(field) : network ? networkScenario(d.unit) : d.unit === 'Z3.2' ? voiceSynonyms : voice ? scenarios.Z3 : sampleLesson ? temperatureSamples : d.unit === 'Z2.3' ? temperatureLimits : scenarios[graphLesson ? 'Z2' : d.unit],
    id = d.unit;
  const execute = (inputs: Inputs[]) =>
    inSandbox<Frame[]>(scenarioWorker, { inputs, source: d.source }, 6500);
  const inputs = { ...defaults(s), ...d.inputs },
    set = (key: string, value: Value) =>
      change({
        inputs: {
          ...inputs,
          [key]: value,
          ...(key === 'prostor' ? { prag: value === 'skladište' ? 150 : 200 } : {}),
        },
      });
  const step = (override: Inputs = {}) =>
    run(async () => {
      if (d.frames.length >= 200)
        throw Error('Trag ima 200 koraka. Spremi ga za usporedbu i započni novi trag.');
      const next = { ...inputs, ...override };
      if(network && (typeof next.metri!=='number' || !Number.isFinite(next.metri) || next.metri<0))
        throw Error('Upiši udaljenost u metrima, nula ili više.');
      if(field?.startsWith('Z1') && (![next.x,next.y].every(Number.isInteger) || Number(next.x)<0 || Number(next.x)>319 || Number(next.y)<0 || Number(next.y)>239))
        throw Error('Upiši cijele koordinate unutar zaslona 320 × 240.');
      if(field?.startsWith('Z6') && (Number(next.prag)<0 || Number(next.prag)>100))
        throw Error('Upiši prag od 0 do 100 %.');
      const previous = d.frames.at(-1);
      if (previous && Number(next.vrijeme) < Number(previous.input.vrijeme))
        throw Error('Vrijeme sljedećeg koraka treba biti veće ili jednako prethodnom.');
      const frames = await execute([...d.frames.map((f) => f.input), next]);
      change({ frames, inputs: { ...next, vrijeme: Number(next.vrijeme) + 1000 }, checks: [] });
    });
  const sequence = (check: boolean) =>
    run(async () => {
      const all = sequenceInputs(s);
      // Keep a pupil's configuration for every preset except inputs explicitly varied in that preset.
      const manual = Object.fromEntries(
        Object.keys(defaults(s))
          .filter((k) => !s.samples.some((row) => k in row))
          .map((k) => [k, inputs[k]]),
      );
      const frames = await execute(all.map((input) => ({ ...input, ...manual })));
      change({
        frames,
        checks: check ? evaluateProbes(s, frames) : [],
        inputs: { ...inputs, vrijeme: Number(frames.at(-1)?.input.vrijeme ?? 0) + 1000 },
      });
    });
  const inputFields = (<div className="g4-fields">
            {[...s.controls, { key: 'vrijeme', label: 'Vrijeme koraka · ms', initial: 1000, step: 1 }].map(
              (c) => (
                <label key={c.key}>
                  {c.label}
                  {'choices' in c && c.choices ? (
                    <select value={String(inputs[c.key])} onChange={(e) => set(c.key, e.target.value)}>
                      {c.choices.map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  ) : typeof c.initial === 'boolean' ? (
                    <input
                      type="checkbox"
                      checked={Boolean(inputs[c.key])}
                      onChange={(e) => set(c.key, e.target.checked)}
                    />
                  ) : (
                    <input
                      type={typeof c.initial === 'number' ? 'number' : 'text'}
                      step={'step' in c ? c.step : undefined}
                      value={String(inputs[c.key] ?? '')}
                      onChange={(e) =>
                        set(c.key, ((sampleLesson && c.key === 'temperatura') || (network && c.key === 'metri')) && e.target.value === '' ? null : typeof c.initial === 'number' ? Number(e.target.value) : e.target.value)
                      }
                    />
                  )}
                </label>
              ),
            )}
          </div>);
  const scene = target && <FrameScene target={target} frames={d.frames} step={step} sequence={() => sequence(false)} busy={busy}>
    {target.station && <details><summary>Podesi ulaze oglednog modela</summary><fieldset disabled={busy}><legend>Ulazi za vlastiti događaj</legend>{inputFields}
      <button type="button" onClick={() => step()}>Izvedi s ovim ulazima</button></fieldset></details>}
    </FrameScene>;
  if (target?.station) return scene;
  const lamp = d.frames.at(-1)?.output.relej;
  return (
    <>
      <section className="g4-panel">
        <h2 id="g4-pokus" tabIndex={-1}>Simulacija</h2>
        {scene}
        {id === 'U6.2' && d.path === 'us2' && <LockAuditWorkshop work={d.lockAudit} disabled={busy} onChange={lockAudit => change({lockAudit})}/>}
        {sampleLesson && <T1Samples note={d.note} disabled={busy} onSave={note=>change({note})}/>}
        {(id==='Z6.3'||id==='Z6.4') && <P1Workshop work={d.p1Work} disabled={busy} onChange={p1Work=>change({p1Work})}/>}
        {hasLessonContext(id) && <LessonContext draft={d} inputs={inputs} busy={busy} step={step} start={() => sequence(false)}/>}
        {(id === 'Z1' || field?.startsWith('Z1')) && (
          <div className="g4-touch-wrap">
            <button
              className="g4-touch"
              aria-label="Dodirni zaslon ILI9341"
              disabled={busy}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const keyboard = e.detail === 0;
                step({
                  x: keyboard
                    ? 160
                    : Math.min(319, Math.max(0, Math.floor(((e.clientX - rect.left - e.currentTarget.clientLeft) * 320) / e.currentTarget.clientWidth))),
                  y: keyboard
                    ? 120
                    : Math.min(239, Math.max(0, Math.floor(((e.clientY - rect.top - e.currentTarget.clientTop) * 240) / e.currentTarget.clientHeight))),
                });
              }}
            >
               {id!=='Z1.2' && <span>Rasvjeta</span>}
              {field && d.frames.map((f,i)=><i key={i} className="g4-touch-mark" style={{left:(Number(f.input.x)+0.5)/320*100+'%',top:(Number(f.input.y)+0.5)/240*100+'%'}} data-inside={f.output.zona===true} aria-hidden="true"/>)}

            </button>
            <strong>Relej {lamp ? 'uključen' : 'isključen'}</strong>
          </div>
        )}
        {field?.startsWith('Z1') && <p>Točka označuje prihvaćen dodir, a križić vanjski. Točne koordinate i stanje releja pročitaj u tablici.</p>}
        {(id === 'Z3' || voice) && <Voice busy={busy} onText={(govor) => step({ govor })} />}
        <fieldset disabled={busy}>
          <legend>Ulazi modela</legend>
          {inputFields}
          <div className="g4-actions">
            <button className="primary" onClick={() => step()}>
              Izvedi korak
            </button>
            <button onClick={() => sequence(false)}>Pokreni zadani niz</button>
            {field && replayLabel[field] && <button disabled={!d.experiments?.A} onClick={()=>run(async()=>{
              const trial=d.experiments?.A;
              if(trial?.kind!=='koraci')throw Error('Najprije zabilježi pokus A.');
              if(field!=='Z1.2' && d.source!==trial.source)throw Error('Za usporedbu vrati program iz A ili s izmijenjenim programom ponovno zabilježi A.');
              const frames=await execute(replayField(field,trial.inputs,inputs));
              change({frames,checks:[],inputs:{...inputs,vrijeme:Number(frames.at(-1)?.input.vrijeme)+1000}});
            })}>{replayLabel[field]}</button>}
            {us && <button disabled={!d.experiments?.A} onClick={()=>run(async()=>{
              const a=d.experiments?.A;
              if(a?.kind!=='koraci')throw Error('Najprije zabilježi pokus A.');
              const frames=await execute(us.repeat(a.inputs));
              change({frames,checks:[],inputs:{...inputs,vrijeme:Number(frames.at(-1)?.input.vrijeme)+1000}});
            })}>Izvedi usporedni pokus iz A</button>}
            {network && <button disabled={!d.experiments?.A} onClick={()=>run(async()=>{
              const trial=d.experiments?.A;
              if(trial?.kind!=='koraci')throw Error('Najprije zabilježi pokus A.');
              if(d.source!==trial.source)throw Error('Za kontroliranu usporedbu vrati isti program kao u A ili s izmijenjenim programom ponovno zabilježi A.');
              const frames=await execute(networkReplay(id,trial.inputs,inputs));
              change({frames,checks:[],inputs:{...inputs,vrijeme:Number(frames.at(-1)?.input.vrijeme)+1000}});
            })}>{id==='Z4.1'?'Ponovi A na odabranoj udaljenosti':'Ponovi A s odabranim pristupnikom'}</button>}
            {id === 'Z3.2' && <button disabled={!d.experiments?.A} onClick={() => run(async()=>{
              const trial=d.experiments?.A;
              if(trial?.kind!=='koraci')throw Error('Najprije zabilježi pokus A.');
              const frames=await execute(trial.inputs);
              change({frames,checks:[],inputs:{...inputs,vrijeme:Number(frames.at(-1)?.input.vrijeme)+1000}});
            })}>Ponovi naredbe iz A</button>}
            <button onClick={() => sequence(true)}>{id === 'Z2.3' ? 'Provjeri niz s granicom 60 °C' : 'Provjeri zadani niz'}</button>
          </div>
        </fieldset>
        <div id="g4-rezultat" tabIndex={-1}>
          {(id === 'Z2' || temperature) && <Series frames={d.frames} />}
          {id === 'U9' && <>
            <p>U načinu AUTO usporedi osvijetljenost s osnovnim pragom. Za svaki novi zahtjev izmjeri razliku vremena ulaza i prvog opaženog odgovora releja. Zabilježi pokus A, promijeni histerezu te ponovi isti niz za B.</p>
            <LightTiming frames={d.frames} label="Mjerenje odziva trenutačnog pokusa"/>
            {d.baseline.length > 0 && <><LightTiming frames={d.baseline} label="Mjerenje odziva prethodnog pokusa"/>
              {d.frames.length > 0 && <p>{sameLightStimuli(d.baseline,d.frames) ? 'Oba traga imaju iste vanjske podražaje i vremena.' : 'Za usporedbu ponovi isti niz vanjskih podražaja u istim trenucima.'}</p>}</>}
          </>}
          {graphLesson && d.frames.length > 0 && <p>{peakDescription(d.frames)}</p>}
          {(field || us) && evidence && d.frames.length ? <ResultTable frames={d.frames} columns={evidence.columns} row={evidence.row} caption="Mjerenje u trenutačnom pokusu"/> :
           network && d.frames.length > 0 ? <ResultTable frames={d.frames} columns={networkColumns} row={networkRow}
            caption="Isporuka paketa u trenutačnom pokusu"/> : voice && d.frames.length > 0 ? <>
            <p className="g4-voice-state" role="status" data-on={lamp === true}>
              <span aria-hidden="true" />Rasvjeta · {lamp === true ? 'uključena' : lamp === false ? 'isključena' : 'nepoznato stanje'}
            </p>
            <VoiceTable frames={d.frames} caption="Obrada naredbi u trenutačnom pokusu"/>
          </> : temperature && d.frames.length > 0 ? <TemperatureTable frames={d.frames} showPeak={graphLesson}/> : <Trace rows={d.frames} />}
        </div>
        {temperature && <>
          <div className="g4-actions">
            <button disabled={busy || !d.frames.length} onClick={() => change({experiments:{...d.experiments,A:capture(d)},...(sampleLesson ? {baseline:structuredClone(d.frames)} : {temperatureA:structuredClone(d.frames)})})}>
              {d.experiments?.A ? 'Zamijeni pokus A' : 'Zabilježi pokus A'}</button>
            {id !== 'Z2.1' && <button disabled={busy || !d.experiments?.A} onClick={() => run(async () => {
              const a = d.experiments?.A;
              if (a?.kind !== 'koraci') throw Error('Najprije zabilježi pokus A.');
              if (id === 'Z2.3') {
                const frames = await execute(a.inputs);
                change({frames,checks:[],inputs:{...inputs,vrijeme:Number(frames.at(-1)?.input.vrijeme)+1000}});
                return;
              }
              if (!a.inputs.some(u => u.temperatura === null))
                throw Error('U pokus A najprije zabilježi niz s praznim očitanjem.');
              if (!Number.isFinite(inputs.temperatura)) throw Error('Upiši temperaturu kojom želiš zamijeniti prazno očitanje.');
              const frames = await execute(a.inputs.map(u => ({...u, temperatura: u.temperatura ?? inputs.temperatura})));
              change({frames, checks:[], inputs:{...inputs,vrijeme:Number(frames.at(-1)?.input.vrijeme) + 1000}});
            })}>{sampleLesson ? 'Ponovi A sa zamjenom praznog očitanja' : 'Ponovi ulaze iz A s trenutačnim programom'}</button>}
            <button disabled={busy || !d.frames.length} onClick={() => change({experiments:{...d.experiments,B:capture(d)}, temperatureB:structuredClone(d.frames)})}>
              {d.experiments?.B ? 'Zamijeni pokus B' : 'Zabilježi pokus B'}</button>
          </div>
          <p role="status">Pokus A · {d.experiments?.A ? 'zabilježen' : 'prazan'} · Pokus B · {d.experiments?.B ? 'zabilježen' : 'prazan'}</p>
          {(['A','B'] as const).map(slot => {
            if (!d.experiments?.[slot]) return null;
            const rows = recordedTemperature(d, slot);
            return <details key={slot}><summary>Spremljeni pokus {slot} · tablica i graf</summary>
              {rows.length ? <><TemperatureTable frames={rows} showPeak={graphLesson}/><Series frames={rows}/>{graphLesson && <p>{peakDescription(rows)}</p>}</> :
                <p>Stariji zapis sadrži ulaze i program. Za novu tablicu i graf ponovno izvedi i zabilježi pokus.</p>}
            </details>;
          })}
          {id === 'Z2.3' && <p>{compareThresholds(d)}</p>}
          <details><summary>Kriteriji za 10 bodova</summary><ul>{criteriaFor(id).map(c =>
            <li key={c.id}>{c.description} ({c.maxPoints} b.)</li>)}</ul></details>
        </>}
        <div className="g4-actions">
          {!temperature && <button
            disabled={busy || !d.frames.length}
            onClick={() => change({ baseline: structuredClone(d.frames) })}
          >
            Sačuvaj trag za usporedbu
          </button>}
          <button
            disabled={busy || !d.frames.length}
            onClick={() => change({ frames: [], checks: [], inputs: { ...d.inputs, vrijeme: 1000 } })}
          >
            Započni novi trag
          </button>
        </div>
        {graphLesson && d.baseline.length > 0 && <details>
          <summary>Ranije sačuvan trag za usporedbu</summary>
          <TemperatureTable frames={d.baseline} showPeak/><Series frames={d.baseline}/>
        </details>}
        {!temperature && d.baseline.length > 0 && (
          <details>
            <summary>Usporedi s prethodnim tragom</summary>
            <Trace rows={d.baseline} />
          </details>
        )}
      </section>
      {d.path === 'us2' && id === 'U3.2' && <DoorTimerLab work={d.doorWork} disabled={busy} change={doorWork=>change({doorWork})}/>}
      {d.path === 'us2' && isMicroLesson(id) && <MicroComparison id={id} work={d.microWork} disabled={busy} change={microWork=>change({microWork})}/>}
      <section className="g4-panel">
        <h2>Upravljački program</h2>
        <p>
          <code>korak(u, s)</code> dobiva ulaze i zapamćeno stanje. Vrati objekt s izlazima koje želiš
          pratiti. Nakon izmjene pokreni isti niz za usporedbu.
        </p>
         {(network || field?.startsWith('Z6')) && d.source !== s.source && <button disabled={busy} onClick={()=>{
           if(window.confirm('Zamijeniti radni program početnim programom za '+id+'? Zabilježeni pokusi ostaju spremljeni.'))
             change({source:s.source,frames:[],checks:[]});
         }}>Učitaj početni program {id}</button>}
         {sampleLesson && d.source !== temperatureSamples.source && <button disabled={busy} onClick={() => {
          if (window.confirm('Zamijeniti upravljački program početnim programom za Z2.2?')) change({source:temperatureSamples.source,frames:[],checks:[]});
        }}>Učitaj početni program Z2.2</button>}
        <textarea
          className="g4-code"
          aria-label="Upravljački program"
          spellCheck={false}
          disabled={busy}
          value={d.source}
          onChange={(e) => change({ source: e.target.value, frames: [], checks: [] })}
        />
      </section>
    </>
  );
}
