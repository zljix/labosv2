import {DetachedView} from '../app/DetachedView';
import { useEffect, useRef, useState } from 'react';
import type { Project } from '../project/model';
import type { SaveCapture } from '../lessons/CaptureButtons';
import { captureBuild, localBuildFile } from '../grading/local';
import { trialSnapshot, trialFile } from '../grading/snapshot';
import { maxSteps } from './httpLab';
import { stationExercise, type StationAction, type StationView, type Report } from './stationLab';
import { stationExcerpt, delayProof } from './stationCourse';
import { SeriesPicker, useSeriesCapture } from './SeriesCapture';
import './http.css';

const address = 'http://postaja.lab:8084/';
const fmt = (n: number) => n.toLocaleString('hr-HR', { maximumFractionDigits: 0 });
const temp = (r: Report) => (r.t === null ? 'Nevaljano mjerenje' : r.t.toLocaleString('hr-HR') + ' °C');
function Reading({ name, row }: { name: string; row?: Report }) {
  return (
    <article>
      <h3>{name}</h3>
      {row ? (
        <>
          <strong>{temp(row)}</strong>
          <span>
            #{row.seq} · {fmt(row.ms)} ms · {row.sim ? 'SIM' : 'DS18B20'}
          </span>
          <span>
            {row.online ? 'ONLINE' : 'OFFLINE'} · {row.mode} / {row.open ? 'OPEN' : 'CLOSED'}
          </span>
          <span>Alarm {row.alarm}</span>
        </>
      ) : (
        <span>Čeka prvi uzorak</span>
      )}
    </article>
  );
}
interface Props {
  project: Project;
  source?: Project;
  view?: StationView;
  busy: boolean;
  running: boolean;
  run: () => void;
  send: (a: StationAction) => void;
  capture: SaveCapture;
  instructions: () => void;
}
export function StationPanel({
  project,
  source,
  view: v,
  busy,
  running,
  run,
  send,
  capture,
  instructions,
}: Props) {
  const id = stationExercise(project)!,
    mp = project.language === 'micropython',
    final = id === 'V4.6',
    labels = ['A · početni prag', 'B · promijenjeni prag', 'C · obnovljeni prag'];
  const [tab, setTab] = useState('Nadzorna stranica'),
    [message, setMessage] = useState(''),
    [saving, setSaving] = useState(false);
  const [url, setUrl] = useState(address),
    [page, setPage] = useState<'home' | 'api' | 'missing' | 'offline'>('home'),
    [device, setDevice] = useState('u07'),
    [queryDevice, setQueryDevice] = useState(''),
    [auto, setAuto] = useState(false),
    [temperature, setTemperature] = useState('29'),
    [proof, setProof] = useState(false);
  const output = useRef<HTMLTextAreaElement>(null),
    local = v?.samples.at(-1),
    saved = project.files['mrezni-pokus.txt'];
  const active = !!v && running && !busy && !v.stopped && v.steps < maxSteps;
  const waiting = !!v?.tickets.some((t) => t.ack === undefined && t.issued > (v.pauses.at(-1)?.start ?? -1));
  const delay = v && delayProof(v);
  const series = useSeriesCapture(project, final ? 'V4.6' : undefined, v?.recipe.boot);
  function navigate() {
    try {
      const u = new URL(url);
      const service = u.protocol === 'http:' && u.hostname === 'postaja.lab' && u.port === '8084';
      setQueryDevice(u.searchParams.get('device') ?? '');
      setPage(
        !service
          ? 'offline'
          : u.pathname === '/'
            ? 'home'
            : u.pathname === (mp ? '/state' : '/api/state')
              ? 'api'
              : 'missing',
      );
    } catch {
      setPage('offline');
    }
  }
  useEffect(() => {
    setAuto(false);
    setProof(false);
    setMessage('');
    setTemperature('29');
  }, [v?.recipe.boot]);
  useEffect(() => {
    if (!active || !auto) return;
    const t = setTimeout(() => send({ kind: 'next' }), 900);
    return () => clearTimeout(t);
  }, [active, auto, v, send]);
  async function save() {
    if (!v || !source || saving || (final && series.message)) return;
    const index = final ? series.index : 0;
    setSaving(true);
    try {
      const raw = trialSnapshot(source);
      if (raw !== trialSnapshot(project))
        throw Error('Nakon izmjene programa ili sklopa ponovno pokreni pločicu.');
      const excerpt = stationExcerpt(v),
        files: Record<string, string> = {
          [trialFile(index)]: JSON.stringify({
            ...JSON.parse(raw),
            station: v.recipe,
            sourceRevision: source.revision,
          }),
          ['postaja-' + index + '.txt']: excerpt,
        };
      files['mrezni-pokus.txt'] = (final ? [0, 1, 2] : [0])
        .map((n) => {
          const s = n === index ? excerpt : project.files['postaja-' + n + '.txt'];
          return s ? (final ? labels[n] + '\n' : '') + s : '';
        })
        .filter(Boolean)
        .join('\n\n');
      const artifact = await captureBuild(source);
      if (artifact) files[localBuildFile(false, index)] = JSON.stringify(artifact);
      await capture(files, project);
      setMessage('Spremljen je ' + (final ? labels[index] : 'mrežni pokus') + '.');
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(saved);
      setMessage('Isječak je kopiran za Word.');
    } catch {
      setProof(true);
      requestAnimationFrame(() => {
        output.current?.focus();
        output.current?.select();
      });
      setMessage('Isječak je označen za kopiranje.');
    }
  }
  function setInput(t: number) {
    if (Number.isFinite(t) && t >= -55 && t <= 125) {
      setTemperature(String(t));
      send({ kind: 'input', temperature: t });
    }
  }
  const clockControls = (
    <div className="http-controls">
      {!running ? (
        <button className="primary" onClick={run}>
          {v ? 'Novo pokretanje' : 'Pokreni pločicu'}
        </button>
      ) : (
        <>
          <button className="primary" disabled={!active || auto} onClick={() => send({ kind: 'next' })}>
            Pomakni sat
          </button>
          <button disabled={!v || v.steps >= maxSteps} aria-pressed={auto} onClick={() => setAuto(!auto)}>
            {auto ? 'Pauziraj sat' : 'Neprekinuti rad'}
          </button>
          {final && <button disabled={busy || saving} onClick={run}>Pokreni novu inačicu</button>}
        </>
      )}
      <span>Sat pločice · {fmt(v?.time ?? 0)} ms</span>
    </div>
  );
  return (
    <section
      className="http-lab"
      id="http-workspace"
      tabIndex={-1}
      aria-label={'Školska postaja ' + id}
      aria-busy={busy}
    >
      {clockControls}
      <div className="http-controls"><button onClick={instructions}>Upute</button></div>
      <nav className="http-tabs" aria-label="Prikaz postaje">
        {['Nadzorna stranica', 'Promet', 'Spremljeni dokaz'].map((s) => (
          <button key={s} aria-pressed={s === tab} onClick={() => setTab(s)}>
            {s}
          </button>
        ))}
      </nav>
      <DetachedView title={"Nadzorna stranica postaje · "+id} label="Otvori nadzornu stranicu postaje u novoj kartici" contentClass="http-lab"
        inline={tab === 'Nadzorna stranica'} toolbar={clockControls} status={message || v?.message}>
          <form
            className="http-address"
            onSubmit={(e) => {
              e.preventDefault();
              navigate();
            }}
          >
            <label>
              Adresa u virtualnom pregledniku
              <input aria-label="Adresa postaje" value={url} onChange={(e) => setUrl(e.target.value)} />
            </label>
            <button>Otvori</button>
          </form>
          {page === 'api' ? (
            <div className="http-traffic">
              <b>HTTP 200 · JSON</b>
              <pre>
                {JSON.stringify(
                  mp
                    ? queryDevice === 'u07'
                      ? {
                          device: 'u07',
                          events: v?.wire.filter((w) => w.route.startsWith('TCP')).slice(-6) ?? [],
                        }
                      : { error: 'Nastavnik treba dodati taj ID prije rada.' }
                    : {
                        device: 'u07',
                        broker_connected: !!v,
                        heartbeat_paused: v?.supervision === false,
                        probe_delay_s: (v?.delay ?? 0) / 1000,
                        telemetry:
                          v?.wire.filter((w) => w.route === 'iot/u07/telemetry').at(-1)?.body ?? null,
                      },
                  null,
                  2,
                )}
              </pre>
            </div>
          ) : page !== 'home' ? (
            <p role="status">
              {page === 'missing'
                ? 'HTTP 404 · nepoznata putanja na postaji.'
                : 'Na toj adresi ili portu nema nastavne usluge.'}{' '}
              Početna adresa je {address}
            </p>
          ) : (
            <>
              <div className="http-controls">
                <label>
                  Promatrani uređaj
                  <input value={device} maxLength={32} onChange={(e) => setDevice(e.target.value)} />
                </label>
              </div>
              {device !== 'u07' && <p role="status">Nema mjerenja za odabranu oznaku.</p>}
              <div className="http-readings">
                <Reading name="Pločica u07" row={local} />
                <Reading name="Primljeno na postaji" row={device === 'u07' ? v?.page : undefined} />
              </div>
              {v && (
                <small>
                  Pokretanje {v.recipe.boot} · LED21 {local?.led ? 'svijetli' : 'ugašen'} · LED47{' '}
                  {local?.blink ? 'treperi' : local?.red ? 'svijetli' : 'ugašen'} · fizički položaj otvora
                  nepoznat
                </small>
              )}
              <div className="http-controls">
                <button
                  disabled={
                    device !== 'u07' ||
                    !active ||
                    !local?.paired ||
                    local.t === null ||
                    local.seq !== v?.page?.seq
                  }
                  onClick={() => send({ kind: 'sample' })}
                >
                  Označi isti uzorak
                </button>
                <span>{v?.marks.length ?? 0} označenih</span>
              </div>
              <div className="http-card">
                <h3>Naredba uređaju</h3>
                <div className="http-controls">
                  {(['OPEN', 'CLOSE', 'AUTO', 'FLY'] as const)
                    .filter((a) => a !== 'FLY' || id === 'V4.4')
                    .map((effect) => (
                      <button
                        key={effect}
                        disabled={
                          device !== 'u07' || !active || !v?.supervision || !v.page?.online || waiting
                        }
                        onClick={() => send({ kind: 'send', effect })}
                      >
                        {effect === 'FLY' ? 'Nepoznata radnja (FLY)' : effect}
                      </button>
                    ))}
                </div>
                {!!v?.tickets.length && (
                  <ul className="http-tickets">
                    {v.tickets
                      .slice(-3)
                      .reverse()
                      .map((t) => (
                        <li key={t.id}>
                          #{t.id} {t.effect} · {t.reason ?? 'čeka potvrdu pločice'}
                          {t.observed ? ' · uzorak #' + t.observed : ''}
                        </li>
                      ))}
                  </ul>
                )}
              </div>
              {id === 'V4.4' ? (
                <div className="http-controls">
                  <label>
                    {mp ? 'Odgoda TCP odgovora' : 'Odgoda odgovora na probu'}
                    <select
                      value={v?.delay ?? 0}
                      disabled={!active}
                      onChange={(e) =>
                        send({ kind: 'delay', ms: Number(e.target.value) === 3000 ? 3000 : 0 })
                      }
                    >
                      <option value="0">0 s</option>
                      <option value="3000">3 s</option>
                    </select>
                  </label>
                  <button disabled={!active} onClick={() => send({ kind: 'supervise', on: !v?.supervision })}>
                    {v?.supervision === false ? 'Obnovi nadzor' : 'Pauziraj nadzor'}
                  </button>
                </div>
              ) : (
                <div className="http-controls">
                  <label>
                    Izvor mjerenja
                    <select
                      disabled={!active}
                      value={v?.sim ? 'sim' : 'ds'}
                      onChange={(e) => send({ kind: 'source', sim: e.target.value === 'sim' })}
                    >
                      <option value="ds">DS18B20 na sklopu</option>
                      <option value="sim">SIM · niz od šest stanja</option>
                    </select>
                  </label>
                  {!v?.sim && (
                    <>
                      <label>
                        Temperatura DS18B20 (°C)
                        <input
                          type="number"
                          step="0.1"
                          min="-55"
                          max="125"
                          value={temperature}
                          onChange={(e) => setTemperature(e.target.value)}
                        />
                      </label>
                      <button
                        disabled={!active || !temperature.trim()}
                        onClick={() => setInput(Number(temperature))}
                      >
                        Zadaj temperaturu
                      </button>
                    </>
                  )}
                </div>
              )}
            </>
          )}
      </DetachedView>
      {tab === 'Promet' && (
        <>
          <p>
            {mp
              ? 'TCP 8765 · jedan JSON redak po poruci. Potvrda obrađene naredbe putuje u sljedećoj telemetriji.'
              : 'MQTT 1883 · pločica prima command. Pločica objavljuje potvrdu na state, mjerenje na telemetry i stanje alarma na alarm.'}
          </p>
          {delay && (
            <p>
              <b>Odgoda 3 s</b> · slanje {delay.d.start} ms → mjerenje #{delay.sample.seq} u {delay.sample.ms}{' '}
              ms → odgovor {delay.d.end} ms.
            </p>
          )}
          <div className="http-traffic">
            {v?.wire
              .slice(-90)
              .reverse()
              .map((line, i) => (
                <details key={v.wire.length - i}>
                  <summary>
                    {fmt(line.at)} ms · {line.route} · {line.body.type ?? 'pretplata'}{' '}
                    {line.body.cmd_id ? '#' + line.body.cmd_id : ''}
                  </summary>
                  <pre>
                    {JSON.stringify(line.body, (k, val) => (k === 'session_token' ? '[skriveno]' : val), 2)}
                  </pre>
                </details>
              ))}
          </div>
        </>
      )}
      {tab === 'Spremljeni dokaz' && (
        <>
          {final && <SeriesPicker capture={series} onChange={() => setMessage('')}/>}
          <div className="http-controls">
            <button
              className="primary"
              disabled={!source || !v?.samples.length || busy || saving || !!series.message}
              onClick={save}
            >
              {final ? series.action : 'Spremi pokus'}
            </button>
            <button disabled={!saved} onClick={copy}>
              Kopiraj za Word
            </button>
            <button disabled={!saved} onClick={() => setProof(!proof)}>
              {proof ? 'Sakrij isječak' : 'Prikaži isječak'}
            </button>
          </div>
          {proof && (
            <textarea ref={output} aria-label="Spremljeni isječak za Word" value={saved ?? ''} readOnly />
          )}
        </>
      )}
      <small role="status" aria-live="polite">
        {message || v?.message}
      </small>
    </section>
  );
}
