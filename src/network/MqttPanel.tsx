import {DetachedView} from '../app/DetachedView';
import { useEffect, useRef, useState } from 'react';
import type { Project } from '../project/model';
import { captureBuild, localBuildFile } from '../grading/local';
import { trialFile, trialSnapshot } from '../grading/snapshot';
import type { SaveCapture } from '../lessons/CaptureButtons';
import {
  mqttBase,
  mqttExercise,
  monitorAddress,
  type Effect,
  type MqttAction,
  type MqttView,
} from './mqttLab';
import { mqttExcerpt } from './mqttCourse';
import { maxSteps, publicFields } from './httpLab';
import './http.css';

const label: Record<Effect, string> = {
  OPEN: 'OPEN',
  CLOSE: 'CLOSE',
  AUTO: 'AUTO',
  DUPLICATE: 'Ponovi istu naredbu',
  EXPIRED: 'Pošalji nakon isteka roka',
  UNKNOWN: 'Nepoznata radnja',
};
const degrees = (t: number | null) =>
  t === null ? 'nevaljano' : t.toLocaleString('hr-HR', { maximumFractionDigits: 1 }) + ' °C';
const moment = (t: number) => (t / 1000).toLocaleString('hr-HR', { maximumFractionDigits: 2 }) + ' s';
interface Props {
  project: Project;
  source?: Project;
  view?: MqttView;
  busy: boolean;
  running: boolean;
  run: () => void;
  send: (a: MqttAction) => void;
  capture: SaveCapture;
  instructions: () => void;
}
export function MqttPanel({
  project,
  source,
  view: v,
  busy,
  running,
  run,
  send: dispatch,
  capture,
  instructions,
}: Props) {
  const id = mqttExercise(project)!,
    [tab, setTab] = useState('Nadzorna stranica'),
    [url, setUrl] = useState(monitorAddress),
    [saving, setSaving] = useState(false),
    [message, setMessage] = useState(''),
    [proof, setProof] = useState(false),
    [auto, setAuto] = useState(false);
  const output = useRef<HTMLTextAreaElement>(null),
    saved = project.files['mrezni-pokus.txt'];
  const active = !!v && running && !busy && !v.stopped && v.steps < maxSteps;
  const state = v?.device === 'u07' && v.broker ? v.state : undefined,
    local = v?.local;
  useEffect(() => {
    setMessage('');
    setProof(false);
    setAuto(false);
    setUrl(monitorAddress);
  }, [v?.recipe.boot]);
  useEffect(() => {
    if (!auto || !active) return;
    const timer = setTimeout(() => send({ kind: 'next' }), 1250);
    return () => clearTimeout(timer);
  }, [auto, active, v, send]);
  function send(a: MqttAction) {
    setMessage('');
    dispatch(a);
  }
  async function save() {
    if (!v || !source) return;
    setSaving(true);
    try {
      const raw = trialSnapshot(source);
      if (raw !== trialSnapshot(project))
        throw Error('Program ili sklop se promijenio. Ponovno pokreni pločicu prije spremanja.');
      const index = id === 'V2.3' ? 1 : 0,
        excerpt = mqttExcerpt(v);
      const files: Record<string, string> = {
        [trialFile(index)]: JSON.stringify({
          ...JSON.parse(raw),
          mqtt: v.recipe,
          sourceRevision: source.revision,
        }),
        'mqtt-isjecak.txt': excerpt,
        'mrezni-pokus.txt': [id === 'V2.3' ? project.files['http-isjecak.txt'] : '', excerpt]
          .filter(Boolean)
          .join('\n\n'),
      };
      const artifact = await captureBuild(source);
      if (artifact) files[localBuildFile(false, index)] = JSON.stringify(artifact);
      await capture(files, project);
      setMessage('MQTT pokus je spremljen. Isječak je spreman za Word.');
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(saved);
      setMessage('Isječak je kopiran.');
    } catch {
      setProof(true);
      requestAnimationFrame(() => {
        output.current?.focus();
        output.current?.select();
      });
      setMessage('Isječak je označen za kopiranje.');
    }
  }
  const clockControls = (
    <div className="http-controls">
      {!running && (
        <button className="primary" onClick={run}>
          {v ? 'Novo pokretanje' : 'Pokreni pločicu'}
        </button>
      )}
      {running && (
        <>
          <button className="primary" disabled={!active || auto} onClick={() => send({ kind: 'next' })}>
            Pomakni sat
          </button>
          <button disabled={!v || v.steps >= maxSteps} aria-pressed={auto} onClick={() => setAuto(!auto)}>
            {auto ? 'Pauziraj sat' : 'Neprekinuti rad'}
          </button>
        </>
      )}
      <span>
        Sat pokusa <b>{moment(v?.time ?? 0)}</b>
      </span>
    </div>
  );
  return (
    <section
      className="http-lab"
      id="http-workspace"
      tabIndex={-1}
      aria-label={'Mreža ' + id}
      aria-busy={busy}
    >
      {clockControls}
      <nav className="http-tabs" aria-label="Mrežni prikazi">
        {['Nadzorna stranica', 'Broker', 'Promet'].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>
      <DetachedView title={"MQTT nadzorna stranica · "+id} label="Otvori MQTT nadzornu stranicu u novoj kartici" contentClass="http-lab"
        inline={tab === 'Nadzorna stranica'} toolbar={clockControls} status={message || v?.message}>
          <form
            className="http-address"
            onSubmit={(e) => {
              e.preventDefault();
              send({ kind: 'visit', url });
            }}
          >
            <label>
              Virtualna adresa
              <input value={url} onChange={(e) => setUrl(e.target.value)} maxLength={160} />
            </label>
            <button disabled={!active}>Otvori adresu</button>
          </form>
          {v && v.page && (
            <>
              <div className="http-controls">
                <label>
                  Promatrani uređaj
                  <input
                    value={v.device}
                    onChange={(e) => send({ kind: 'watch', device: e.target.value })}
                    maxLength={24}
                    disabled={!active}
                  />
                </label>
              </div>
              <div className="http-readings">
                <article>
                  <h3>Izlaz pločice u07</h3>
                  {local ? (
                    <>
                      <b>
                        {local.t === null ? 'Pokušaj #' + local.seq : '#' + local.sampleSeq} ·{' '}
                        {degrees(local.t)}
                      </b>
                      <small>
                        {local.time} ms · pokretanje {v.recipe.boot}
                      </small>
                      <small>
                        LED21 {local.led ? 'svijetli' : 'ugašen'} · LED47{' '}
                        {local.fault && local.blink ? 'treperi' : local.alarmLed ? 'svijetli' : 'ugašen'}
                      </small>
                      <small>
                        {local.pulse === null ? 'Servo bez impulsa' : 'Impuls serva ' + local.pulse + ' µs'}
                      </small>
                    </>
                  ) : (
                    <p>Čekam prvi lokalni uzorak.</p>
                  )}
                </article>
                <article>
                  <h3>Na nadzornoj stranici</h3>
                  {state ? (
                    <>
                      <b>
                        {state.t === null ? 'Pokušaj #' + state.seq : '#' + state.sampleSeq} ·{' '}
                        {degrees(state.t)}
                      </b>
                      <small>
                        u07 · {state.time} ms · pokretanje {v.recipe.boot}
                      </small>
                      <strong>
                        {state.online ? 'ONLINE' : 'OFFLINE'} · {state.mode}/{state.open ? 'OPEN' : 'CLOSED'}
                      </strong>
                      <small>
                        Alarm {state.alarm} · memorija {state.alarmMemory ? 'ON' : 'OFF'}
                      </small>
                      {state.t === null && state.sampleValue !== null && (
                        <small>
                          Posljednji valjani uzorak #{state.sampleSeq} · {degrees(state.sampleValue)} ·{' '}
                          {state.sampleTime} ms
                        </small>
                      )}
                    </>
                  ) : (
                    <p>{v.device === 'u07' ? 'Čekam objavu state.' : 'Nema mjerenja za odabranu oznaku.'}</p>
                  )}
                </article>
              </div>
              <div className="http-controls">
                <button disabled={!active || !state} onClick={() => send({ kind: 'sample' })}>
                  Označi isti uzorak
                </button>
                <span>
                  Označeni uzorci{' '}
                  {v.marks.map((n) => '#' + v.observations.find((o) => o.seq === n)?.sampleSeq).join(', ') ||
                    '—'}
                </span>
              </div>
              {id !== 'V2.5' && (
                <>
                  <div className="http-controls">
                    {(['OPEN', 'CLOSE', 'AUTO'] as const).map((e) => (
                      <button
                        key={e}
                        disabled={!active || !state?.online || !v.supervision}
                        onClick={() => send({ kind: 'send', effect: e })}
                      >
                        {e}
                      </button>
                    ))}
                  </div>
                  <div className="http-controls">
                    {(id === 'V2.S'
                      ? (['DUPLICATE', 'EXPIRED'] as const)
                      : id === 'V2.4'
                        ? (['DUPLICATE', 'UNKNOWN'] as const)
                        : []
                    ).map((e) => (
                      <button
                        disabled={!active || !state?.online || !v.supervision}
                        key={e}
                        onClick={() => send({ kind: 'send', effect: e })}
                      >
                        {label[e]}
                      </button>
                    ))}
                    <button
                      disabled={!active || !state}
                      onClick={() => send({ kind: 'supervise', on: !v.supervision })}
                    >
                      {v.supervision ? 'Pauziraj nadzor' : 'Obnovi nadzor'}
                    </button>
                  </div>
                  <ul className="http-tickets">
                    {v.device === 'u07' &&
                      v.tickets
                        .slice(-8)
                        .reverse()
                        .map((t, i) => (
                          <li key={i}>
                            <b>
                              {label[t.effect]} · #{t.id}
                            </b>{' '}
                            · {t.reason ?? (t.commandLine ? 'čeka ACK' : 'čeka dostavu')}
                            {t.measured ? ' · izlaz potvrđen' : null}
                          </li>
                        ))}
                  </ul>
                </>
              )}
              <details open={id === 'V2.5' || id === 'V2.6' || undefined}>
                <summary>Ulaz senzora DS18B20</summary>
                <div className="http-controls">
                  {[25.8, 28, 29, 29.9, 30].map((t) => (
                    <button
                      key={t}
                      disabled={!active}
                      onClick={() => send({ kind: 'input', temperature: t })}
                    >
                      {degrees(t)}
                    </button>
                  ))}
                  <button disabled={!active} onClick={() => send({ kind: 'input', fault: 'disconnected' })}>
                    Odspoji senzor
                  </button>
                  <button disabled={!active} onClick={() => send({ kind: 'input', fault: 'none' })}>
                    Obnovi senzor
                  </button>
                </div>
                <p>Promjenu ulaza vidiš pri sljedećem mjerenju.</p>
              </details>
            </>
          )}
          {v && !v.page && <p role="status">{v.message}</p>}
      </DetachedView>
      {tab === 'Broker' && (
        <>
          <h3>MQTT broker · port 1883</h3>
          <p>
            Pločica objavljuje mjerenje na <code>state</code>. Nadzorna aplikacija objavljuje naredbe i poruke
            nadzora na <code>command</code>. Pločica šalje potvrdu na <code>ack</code>.
          </p>
          {v && (
            <>
              <p>
                Broker {v.broker ? 'radi' : 'je zaustavljen'} · nadzor aplikacije{' '}
                {v.supervision ? 'aktivan' : 'pauziran'}
              </p>
              <ul>
                <li>ESP32 sluša {v.topics.join(', ') || '—'}</li>
                <li>
                  Nadzorna aplikacija sluša{' '}
                  {v.broker
                    ? mqttBase(v.recipe.profile) + 'state i ' + mqttBase(v.recipe.profile) + 'ack'
                    : '—'}
                </li>
              </ul>
              <button disabled={!active} onClick={() => send({ kind: 'broker', on: !v.broker })}>
                {v.broker ? 'Zaustavi broker' : 'Pokreni broker'}
              </button>
            </>
          )}
        </>
      )}
      {tab === 'Promet' && (
        <>
          <h3>Pretplate i objave</h3>
          <p>
            Otvori objavu na temi <code>ack</code> i poveži je s naredbom istoga <code>cmd_id</code>.
          </p>
          <div className="http-traffic">
            {v?.traffic
              .slice()
              .reverse()
              .map((row) => {
                const t = v.tickets.find((t) => t.ackLine === row.n);
                return (
                  <details key={row.n}>
                    <summary>
                      #{row.n} {row.verb} {row.topic}
                      {row.body.cmd_id ? ' · cmd_id ' + row.body.cmd_id : ''}
                    </summary>
                    <p>
                      {row.sender} {row.receiver ? ' → ' + row.receiver : ''} · {moment(row.time)}
                    </p>
                    <pre>{JSON.stringify(publicFields(row.body), null, 2)}</pre>
                    {t && (
                      <button disabled={!active} onClick={() => send({ kind: 'select', line: row.n })}>
                        {v.selected.includes(row.n) ? 'Označen par' : 'Označi par command–ack'} · #{t.id}
                      </button>
                    )}
                  </details>
                );
              })}
          </div>
        </>
      )}
      <p role="status">{message || v?.message}</p>
      <div className="http-controls">
        <button
          className="primary"
          disabled={!v?.steps || busy || saving || !source}
          onClick={() => void save()}
        >
          Spremi MQTT pokus
        </button>
        {saved && <button onClick={() => void copy()}>Kopiraj za Word</button>}
        <button onClick={instructions}>Upute za vježbu</button>
      </div>
      {proof && <textarea ref={output} readOnly value={saved} aria-label="Isječak za Word" />}
    </section>
  );
}
