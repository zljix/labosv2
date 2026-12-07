import { History, Scene, useLessonScene } from '../grade4/context/Scene';
import { RequestOutcome } from '../grade4/context/Transfer';
import { FrameHistory } from '../grade4/context/FrameScene';
import { ClassroomLightLab } from './ClassroomLightLab';
import { emptyClassroomWork } from './classroomLight';
import {LightComparison} from './LightComparison';
import {isRestStation} from './restEvidence';
import {RestGuide} from './RestGuide';
import {RestHistory} from './RestHistory';
import { useState } from 'react';
import { Guide } from './LessonGuide';
import { isStation } from './guide';
import {
  emptyStation,
  lightRun,
  readStation,
  restTrace,
  stationAssess,
  stationCriteria,
  type Op,
} from './station';
import type { Draft } from '../grade4/drafts';

export function StationPanel({
  d,
  change,
  disabled,
}: {
  d: Draft;
  change: (p: Partial<Draft>) => void;
  disabled: boolean;
}) {
  const target = useLessonScene();
  const [node, setNode] = useState<'P1' | 'P2'>('P1'),
    [temp, setTemp] = useState('22'),
    [rh, setRh] = useState('55'),
    [time, setTime] = useState('1000'),
    [key, setKey] = useState('');
  const [width, setWidth] = useState('0'),
    [interval, setInterval] = useState('200'),
    [pred, setPred] = useState(''),
    [error, setError] = useState('');
  if (!isStation(d.unit)) return null;
  const w = d.station ?? emptyStation(),
    results = stationAssess(d.unit, w),
    limits = disabled || w.ops.length >= 80;
  function add(o: Op) {
    try {
      const station = readStation({ ...w, ops: [...w.ops, o] }, d.unit);
      change({ station });
      setError('');
    } catch {
      setError('Provjeri brojeve, oznaku uzorka i dopuštene vrijednosti.');
    }
  }
  const rows = restTrace(w.ops),
    runs = w.ops.flatMap((o) => (o.kind === 'light' ? [lightRun(o)] : [])),
    last = runs.at(-1);
  const hint: Record<string, string> = {
    'Z5.1': 'Koliko je uzoraka ostalo na poslužitelju?',
    'Z5.2': 'Koji si ID uspješno pronašao nakon pogreške 404?',
    'Z5.4': 'ID-evi prva tri prihvaćena uzorka prema vremenu mjerenja (odvoji razmakom)',
    'U9.1': 'Kašnjenje trajnog zahtjeva posljednjeg osnovnog niza (ms)',
    'U9.2': 'Donja i gornja granica (lx), odvojene razmakom',
    'U9.3': 'Odabrana poluširina (lx) pri istom razmaku kao u posljednjem pokusu',
  };
  const restControls = <>
<fieldset disabled={limits}>
            <legend>Čvor · POST /mjerenja</legend>
            <div className="g4-fields">
              <label>
                Izvor
                <select value={node} onChange={(e) => setNode(e.target.value as 'P1' | 'P2')}>
                  <option>P1</option>
                  <option>P2</option>
                </select>
              </label>
              {(
                [
                  ['Temperatura (°C)', temp, setTemp],
                  ['Vlaga (%)', rh, setRh],
                  ['Vrijeme mjerenja (ms)', time, setTime],
                ] as const
              ).map(([label, v, set]) => (
                <label key={label}>
                  {label}
                  <input type="number" step="any" value={v} onChange={(e) => set(e.target.value)} />
                </label>
              ))}
            </div>
            <button
              disabled={[temp, rh, time].some((v) => !v.trim())}
              onClick={() => add({ kind: 'send', node, temp: +temp, rh: +rh, time: +time })}
            >
              Pošalji uzorak
            </button>
          </fieldset>
          <fieldset disabled={limits}>
            <legend>Klijentski preglednik · GET /mjerenja/ID</legend>
            <label>
              ID za dohvat
              <input value={key} maxLength={24} placeholder="P1-1" onChange={(e) => setKey(e.target.value)} />
            </label>
            <button disabled={!key.trim()} onClick={() => add({ kind: 'get', id: key.trim() })}>
              Dohvati uzorak
            </button>
          </fieldset>
  </>;
  const lightControls = <>
<p>
            Prag je 200 lx. Relej se uključuje ispod donje granice, a isključuje na gornjoj. Trajni zahtjev za
            rasvjetom promatraj od sedmog uzorka. Rok u U9.3 je 400 ms.
          </p>
          <p>
            Slijed osvijetljenosti (lx):{' '}
            {lightRun({ kind: 'light', width: 0, interval: 100, predicted: 0 })
              .frames.map((f) => f.input.lux)
              .join(' → ')}
            .
          </p>
          <fieldset disabled={limits}>
            <legend>Postavke pokusa</legend>
            <div className="g4-fields">
              <label>
                Poluširina histereze (lx)
                <input
                  type="number"
                  min="0"
                  max="20"
                  value={width}
                  onChange={(e) => setWidth(e.target.value)}
                />
              </label>
              <label>
                Razmak uzoraka (ms)
                <select value={interval} onChange={(e) => setInterval(e.target.value)}>
                  {[100, 200, 500].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                Predviđeni broj preklapanja
                <input
                  type="number"
                  min="0"
                  max="20"
                  value={pred}
                  onChange={(e) => setPred(e.target.value)}
                />
              </label>
            </div>
            <button
              disabled={!width.trim() || !pred.trim()}
              onClick={() => add({ kind: 'light', width: +width, interval: +interval, predicted: +pred })}
            >
              Izvedi i zabilježi niz
            </button>
          </fieldset>
  </>;
  const scene = target && <Scene target={target}>
    <div id={target.station ? undefined : 'g4-pokus'} tabIndex={-1}>{d.unit.startsWith('Z') ? restControls : lightControls}</div>
    {error && <p role="alert">{error}</p>}
    {d.unit.startsWith('Z') ? <History rows={rows} label="Zahtjev">{r => <RequestOutcome
      method={r.o.kind === 'send' ? 'POST' : 'GET'} status={r.status} count={r.count}
      message={r.o.kind === 'send' ? `${r.o.node} · ${r.o.temp} °C · ${r.o.rh} %` : r.id}
      record={r.sample ? `${r.id} · ${r.sample.temp} °C · ${r.sample.rh} %` : '—'}/>}</History>
      : <><FrameHistory topic="U9" rows={last?.frames ?? []}/>{last && <p>Preklapanja: {last.switches}. Odziv na trajni zahtjev: {last.delay === null ? 'nije zabilježen' : last.delay + ' ms'}.</p>}</>}
  </Scene>;
  if (target?.station) return scene;
  return (
    <>
      <div className="g4-panel">
         {isRestStation(d.unit)?<RestGuide unit={d.unit} prediction={d.prediction??''}
          onPrediction={prediction=>change({prediction})} disabled={disabled}/>:<><Guide id={d.unit}/><label>Moje predviđanje prije pokusa A<textarea maxLength={2000} disabled={disabled} value={d.prediction??''} onChange={e=>change({prediction:e.target.value})}/></label></>}
      </div>
      {d.unit.startsWith('Z') ? (
        <section className="g4-panel">
          <h2 id={target ? undefined : "g4-pokus"} tabIndex={-1}>Čvor, REST usluga i preglednik</h2>
          {target ? scene : restControls}
          <div id="g4-rezultat" tabIndex={-1}><RestHistory rows={rows} disabled={limits} onGet={id=>add({kind:'get',id})}/></div>
        </section>
      ) : (
        <section className="g4-panel">
          <h2 id={target ? undefined : "g4-pokus"} tabIndex={-1}>Upravljanje rasvjetom</h2>
          {target ? scene : lightControls}
          {!last && <p id="g4-rezultat" tabIndex={-1}>Izvedi niz za prikaz vremenskog traga releja.</p>}
          {last && (
            <>
              <h3 id="g4-rezultat" tabIndex={-1}>Vremenski trag posljednjeg pokusa</h3>
              <div style={{ overflowX: 'auto' }}>
                <table aria-labelledby="g4-rezultat">
                  <thead>
                    <tr>
                      <th>t (ms)</th>
                      <th>Osvjetljenje (lx)</th>
                      <th>Relej</th>
                    </tr>
                  </thead>
                  <tbody>
                    {last.frames.map((f, i) => (
                      <tr key={i}>
                        <td>{f.input.vrijeme}</td>
                        <td>{f.input.lux}</td>
                        <td>{f.output.relej ? 'Uključen' : 'Isključen'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h3>Spremljeni pokusi</h3>
              <LightComparison work={w}/>
            </>
          )}
        </section>
      )}
      {(d.unit === 'U9.2' || d.unit === 'U9.3') && <ClassroomLightLab unit={d.unit} disabled={disabled}
        work={w.classroom ?? emptyClassroomWork()} change={classroom=>change({station:{...w,classroom}})}/>}
      {!target && error && <p role="alert">{error}</p>}
      {w.ops.length === 80 && <p>Dnevnik je pun. Dovrši odgovor i zaključak.</p>}
      <section className="g4-panel">
        <h2>Samostalna provjera</h2>
        <label>
          {hint[d.unit]}
          <input
            maxLength={180}
            value={w.answer}
            disabled={disabled}
            onChange={(e) => change({ station: { ...w, answer: e.target.value } })}
          />
        </label>
        <ul>
          {stationCriteria[d.unit].map((c, i) => (
            <li key={c}>
              {results[i].pass ? 'Ostvareno' : 'Za provjeriti'} · {[2, 3, 3, 2][i]} b. · {c}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
