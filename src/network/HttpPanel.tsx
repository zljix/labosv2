import {DetachedView} from '../app/DetachedView';
import { TimingPanel } from './TimingPanel';
import { seriesNames } from './httpCourse';
import { SeriesPicker, useSeriesCapture } from './SeriesCapture';
import { useEffect, useRef, useState } from 'react';
import type { Project } from '../project/model';
import type { SaveCapture } from '../lessons/CaptureButtons';
import { captureBuild, localBuildFile } from '../grading/local';
import { trialFile, trialSnapshot, responseFile } from '../grading/snapshot';
import { answerChoices } from '../grading/collections';
import { StationEvidence } from '../lessons/CollectionMaterials';
import {
  address,
  commands,
  consecutiveCount,
  demoKey,
  httpExercise,
  httpQuestion,
  maxSteps,
  publicFields,
  tracePath,
  wordExcerpt,
  type Action,
  type HttpView,
} from './httpLab';
import './http.css';

const temperature = (t: number | null) =>
  t === null ? 'nevaljano' : t.toLocaleString('hr-HR', { minimumFractionDigits: 1 }) + ' °C';
const moment = (ms: number) => (ms / 1000).toLocaleString('hr-HR', { maximumFractionDigits: 2 }) + ' s';
type Props = {
  project: Project;
  source?: Project;
  view?: HttpView;
  busy: boolean;
  running: boolean;
  run: () => void;
  send: (a: Action) => void;
  capture: SaveCapture;
  instructions: () => void;
};

export function HttpPanel({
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
  const [tab, setTab] = useState('Preglednik'),
    [url, setUrl] = useState(address),
    [key, setKey] = useState(''),
    [watch, setWatch] = useState('u07'),
    [auto, setAuto] = useState(false),
    [receipt, setReceipt] = useState(''),
    [saving, setSaving] = useState(false);
  const id = httpExercise(project) ?? 'V2.1',
    timing = id === 'V2.2',
    comparison = id === 'V2.3';
  const series = useSeriesCapture(project, timing ? 'V2.2' : undefined, v?.recipe.boot);
  const proof = useRef<HTMLTextAreaElement>(null);
  const [showProof, setShowProof] = useState(false);
  const saved = project.files['mrezni-pokus.txt'];
  const cpp = project.language === 'arduino-cpp',
    active = !!v && (running || v.stopped) && !busy,
    web = v?.displayed,
    local = v?.local;
  const signature = v?.recipe.boot;
  useEffect(() => {
    setAuto(false);
    setReceipt('');
    setKey('');
    setWatch('u07');
    setUrl(address);
  }, [signature, timing]);
  useEffect(() => {
    if (!auto || !running || !active || !v || v.steps >= maxSteps) return;
    const timer = setTimeout(() => send({ kind: 'next' }), 1500);
    return () => clearTimeout(timer);
  }, [auto, active, v, send, running]);
  async function save() {
    if (!v || !source || saving || (timing && series.message)) return;
    setSaving(true);
    setReceipt('');
    try {
      const raw = trialSnapshot(source);
      if (raw !== trialSnapshot(project))
        throw Error('Program ili sklop je promijenjen. Pokreni novu inačicu prije spremanja.');
      const snapshot = { ...JSON.parse(raw), network: v.recipe, sourceRevision: source.revision };
      const index = timing ? series.index : 0;
      const files: Record<string, string> = { [trialFile(index)]: JSON.stringify(snapshot) };
      if (timing) {
        const texts = seriesNames.map((name, i) =>
          i === index ? name + '\n' + wordExcerpt(v) : project.files['mrezna-serija-' + i + '.txt'],
        );
        files['mrezna-serija-' + index + '.txt'] = texts[index];
        files['mrezni-pokus.txt'] = texts.filter(Boolean).join('\n\n');
      } else if(comparison && JSON.parse(project.files['zbirka.json']).gradingVersion===3){
        files['http-isjecak.txt']=wordExcerpt(v);
        files['mrezni-pokus.txt']=[files['http-isjecak.txt'],project.files['mqtt-isjecak.txt']].filter(Boolean).join('\n\n');
      } else files['mrezni-pokus.txt'] = wordExcerpt(v);
      const artifact = await captureBuild(source);
      if (artifact) files[localBuildFile(false, index)] = JSON.stringify(artifact);
      await capture(files, project);
      setReceipt('Pokus je spremljen. Možeš kopirati isječak za Word.');
    } catch (e) {
      setReceipt((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(saved);
      setReceipt('Isječak za Word je kopiran.');
    } catch {
      setShowProof(true);
      requestAnimationFrame(() => {
        proof.current?.focus();
        proof.current?.select();
      });
      setReceipt('Isječak je označen. Odaberi Kopiraj.');
    }
  }
  const clockControls = (
    <div className="http-controls">
      {!running && (
        <button className="primary" onClick={run}>
          {v ? 'Novo pokretanje' : 'Pokreni pločicu'}
        </button>
      )}
      {timing && running && (
        <button disabled={busy} onClick={run}>
          Pokreni novu seriju
        </button>
      )}
      {v?.stopped && <button onClick={() => send({ kind: 'wait' })}>Pričekaj 2 s</button>}
      {running && (
        <>
          <button
            className="primary"
            disabled={!active || auto || (v?.steps ?? 0) >= maxSteps}
            onClick={() => send({ kind: 'next' })}
          >
            {timing ? 'Pomakni sat' : 'Sljedeća razmjena'}
          </button>
          <button
            aria-pressed={auto}
            disabled={!v || (v?.steps ?? 0) >= maxSteps}
            onClick={() => setAuto(!auto)}
          >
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
      id="http-workspace"
      tabIndex={-1}
      className="http-lab"
      aria-busy={busy}
      aria-label={'Mreža ' + id}
    >
      <details className="http-card" open={!v || undefined}>
        <summary>Kartica uređaja · u07</summary>
        <p>
          Školski poslužitelj <code>{address}</code>
          {cpp && (
            <>
              {' '}
              · ogledni ključ <code>{demoKey}</code>
            </>
          )}
        </p>
        <p>ESP32 šalje mjerenja. Preglednik prikazuje mjerenje i šalje naredbu odabranom uređaju.</p>
      </details>
      {clockControls}
      <nav className="http-tabs" aria-label="Mrežni prikazi">
        {['Preglednik', 'Poslužitelj', 'Promet'].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>
      <DetachedView title={"HTTP preglednik · "+id} label="Otvori simulirani preglednik u novoj kartici" contentClass="http-lab"
        inline={tab === 'Preglednik'} toolbar={clockControls} status={v?.message ?? 'Pokreni pločicu i otvori virtualnu adresu.'}>
          <form
            className="http-address"
            onSubmit={(e) => {
              e.preventDefault();
              send({ kind: 'open', value: url });
            }}
          >
            <label>
              Virtualna adresa
              <input
                value={url}
                maxLength={160}
                onChange={(e) => setUrl(e.target.value)}
                spellCheck={false}
              />
            </label>
            <button disabled={!active}>Otvori adresu</button>
          </form>
          {v?.page && (
            <>
              <div className="http-controls">
                <label>
                  Promatrani uređaj
                  <input
                    value={watch}
                    maxLength={32}
                    onChange={(e) => {
                      setWatch(e.target.value);
                      send({ kind: 'view', value: e.target.value });
                    }}
                    disabled={!active}
                  />
                </label>
                <button disabled={!active} onClick={() => send({ kind: 'refresh' })}>
                  Osvježi
                </button>
              </div>
              <div className="http-readings">
                <article>
                  <h3>Izlaz uređaja</h3>
                  {local ? (
                    <>
                      <b>
                        #{local.seq} · {temperature(local.temperature)}
                      </b>
                      <small>
                        {local.device} · {local.time} ms
                      </small>
                      <small>Pokretanje {local.boot}</small>
                    </>
                  ) : (
                    <p>Čekam prvi uzorak.</p>
                  )}
                </article>
                <article>
                  <h3>U pregledniku</h3>
                  {web ? (
                    <>
                      <b>
                        #{web.seq} · {temperature(web.temperature)}
                      </b>
                      <small>
                        {web.device} · {web.time} ms
                      </small>
                      <small>Pokretanje {web.boot}</small>
                    </>
                  ) : (
                    <p>
                      {!v.on
                        ? 'Usluga je zaustavljena.'
                        : v.device === 'u07'
                          ? 'Čekam prvi uzorak.'
                          : 'Za ovu oznaku nema mjerenja.'}
                    </p>
                  )}
                </article>
              </div>
              <div className="http-controls">
                <button
                  disabled={
                    !active || !local?.valid || !web?.valid || !!v.marks.some((m) => m.seq === local.seq)
                  }
                  onClick={() => local && send({ kind: 'mark', boot: local.boot, seq: local.seq })}
                >
                  Označi isti uzorak
                </button>
                <span>
                  {timing ? 'Uzastopno označeno' : 'Uspoređeno'}{' '}
                  <b>{timing ? consecutiveCount(v) : Math.min(3, v.marks.length)} / 3</b>
                </span>
              </div>
              {web && (
                <p className="http-target">
                  Zadnje prijavljeno stanje {v.time - (v.lastSeen ?? 0) > 6000 ? '(zastarjelo) ' : ''}
                  <b>
                    {web.manual ? 'MANUAL' : 'AUTO'} · {web.open ? 'OPEN' : 'CLOSED'}
                  </b>
                </p>
              )}
              {!timing && cpp && (
                <label>
                  Ogledni upravljački ključ
                  <input
                    aria-label="Ogledni upravljački ključ"
                    autoComplete="off"
                    maxLength={24}
                    value={key}
                    onChange={(e) => setKey(e.target.value)}
                    placeholder="Pogledaj karticu uređaja"
                  />
                </label>
              )}
              <div className="http-controls">
                {!timing &&
                  commands.map((c) => (
                    <button
                      key={c}
                      disabled={!active || !web || !v.on || v.time - (v.lastSeen ?? 0) > 6000}
                      onClick={() =>
                        send({ kind: 'command', command: c, authorized: !cpp || key === demoKey })
                      }
                    >
                      {c}
                    </button>
                  ))}
              </div>
              {timing && <TimingPanel key={v.recipe.boot} view={v} active={active} send={send} />}
              {v.device === 'u07' && v.tickets.length > 0 && (
                <ol className="http-tickets">
                  {v.tickets
                    .slice(-5)
                    .reverse()
                    .map((t) => (
                      <li key={t.id}>
                        <b>
                          #{t.id} {t.command}
                        </b>
                        <span>
                          {t.ack !== undefined
                            ? 'ACK #' + t.id + ' · ' + (t.accepted ? 'prihvaćeno' : 'odbijeno')
                            : t.delivered !== undefined
                              ? 'Pločica je preuzela naredbu. Čeka se ACK.'
                              : v.time - t.issued > 4000 && !cpp
                                ? 'Istekla je prije isporuke.'
                                : 'Usluga je zaprimila naredbu. Čeka se uređaj.'}
                        </span>
                      </li>
                    ))}
                </ol>
              )}
            </>
          )}
          {!v?.page && v?.url && (
            <button disabled={!active} onClick={() => send({ kind: 'refresh' })}>
              Osvježi
            </button>
          )}
      </DetachedView>
      {tab === 'Poslužitelj' && (
        <>
          <h3>Školska HTTP usluga · port 8080</h3>
          <p>
            Stanje usluge <b>{v ? (v.on ? 'radi' : 'zaustavljena') : 'čeka početak pokusa'}</b>
          </p>
          <button disabled={!active} onClick={() => v && send({ kind: 'service', on: !v.on })}>
            {v?.on ? 'Zaustavi uslugu' : 'Pokreni uslugu'}
          </button>
          <p>
            {v?.latest
              ? 'u07 · uzorak #' + v.latest.seq + ' · zadnji prijenos u ' + moment(v.lastSeen ?? 0)
              : 'Na uslugu još nije stiglo mjerenje.'}
          </p>
        </>
      )}
      {tab === 'Promet' && (
        <>
          <h3>Zahtjevi i odgovori</h3>
          {comparison && (
            <p>
              {cpp
                ? 'Otvori POST /api/state s potvrdom OPEN u tijelu zahtjeva.'
                : 'Otvori POST /api/update s OPEN u odgovoru.'}{' '}
              Označi taj par zahtjeva i odgovora za svoj dokaz.
            </p>
          )}
          {comparison && v?.inspected && (
            <p>
              Odabrana razmjena #{v.inspected.n} · {v.inspected.method} {tracePath(v.inspected.path)}
            </p>
          )}
          {!v?.traffic.length && <p>Otvori virtualnu adresu ili pokreni razmjenu.</p>}
          <div className="http-traffic">
            {v?.traffic
              .slice()
              .reverse()
              .map((r) => (
                <details key={r.n}>
                  <summary>
                    <small>
                      {moment(r.time)} · {r.sender} → poslužitelj
                    </small>
                    <b>
                      {r.method} {tracePath(r.path)}
                    </b>
                    <span>{r.status === null ? 'Usluga nije dostupna' : 'HTTP ' + r.status}</span>
                  </summary>
                  <h4>Zahtjev</h4>
                  <pre>{JSON.stringify(publicFields(r.request), null, 2)}</pre>
                  <h4>Odgovor</h4>
                  <pre>{JSON.stringify(publicFields(r.response), null, 2)}</pre>
                  {comparison && (
                    <button disabled={!active} onClick={() => send({ kind: 'inspect', line: r.n })}>
                      Označi ovu razmjenu
                    </button>
                  )}
                </details>
              ))}
          </div>
        </>
      )}
      <p role="status">{v?.message ?? 'Pokreni pločicu i otvori virtualnu adresu.'}</p>
      {!!v?.pins && (
        <small>
          Izmjereni izlazi sklopa · LED21 {v.pins.led ? 'svijetli' : 'ugašena'} · servo{' '}
          {v.pins.pulse === null ? 'bez impulsa' : Math.round(v.pins.pulse) + ' µs'}
        </small>
      )}
      {timing && <SeriesPicker capture={series} onChange={() => setReceipt('')}/>}
      <div className="http-controls">
        <button
          disabled={!v?.steps || busy || saving || !!series.message}
          onClick={() => {
            setAuto(false);
            void save();
          }}
        >
          {timing ? series.action : 'Spremi pokus'}
        </button>
        {saved && <button onClick={() => void copy()}>Kopiraj za Word</button>}
        <button onClick={instructions}>Upute i bodovi</button>
      </div>
      {saved && (
        <details open={showProof} onToggle={(e) => setShowProof(e.currentTarget.open)}>
          <summary>Spremljeni isječak za Word</summary>
          <textarea ref={proof} readOnly value={saved} aria-label="Isječak za Word" />
        </details>
      )}
      <div role="status">{receipt}</div>
    </section>
  );
}

export function HttpInstructions({
  project,
  open,
  save,
  catalog,
}: {
  project: Project;
  open: () => void;
  save: (files: Record<string, string>) => void;
  catalog: () => void;
}) {
  return (
    <article className="lesson-content">
      <div className="lesson-title">
        <div>
          <span className="lesson-kicker">
            IoT · ESP32-S3 · {project.language === 'micropython' ? 'MicroPython' : 'Arduino/C++'}
          </span>
          <h2>V2.1 · Put mjerenja i naredbe</h2>
        </div>
        <button onClick={catalog}>Moja zbirka</button>
      </div>
      <section>
        <h3 id="collection-step-1" tabIndex={-1}>
          1 · Usporedi tri uzorka
        </h3>
        <p>
          Otvori Mrežu, pokreni pločicu i otvori adresu s kartice uređaja. Upiši oznaku u07. Svaka „Sljedeća
          razmjena” pomiče sat. „Osvježi” ponovno čita stranicu.
        </p>
        <p>
          U Izlazu i u pregledniku pronađi isti uređaj, pokretanje, broj uzorka i temperaturu. Označi par.
          Osvježi stranicu dvaput prije sljedećeg mjerenja. Ponovi s još dva nova uzorka. Svaki valjani par
          vrijedi jedan bod.
        </p>
        <button className="primary" onClick={open}>
          Otvori Mrežu
        </button>
      </section>
      <section>
        <h3 id="collection-step-2" tabIndex={-1}>
          2 · Pošalji OPEN, CLOSE i AUTO
        </h3>
        <label>
          Pri 25 °C i zatvorenom cilju predvidi kada će se upaliti LED21.
          <textarea
            maxLength={1000}
            value={project.files['predvidjanje-http.txt'] ?? ''}
            onChange={(e) => save({ 'predvidjanje-http.txt': e.target.value })}
          />
        </label>
        <p>
          Pošalji OPEN. Zabilježi koji broj vrati usluga i koji cilj još pokazuje stranica. Pomakni razmjenu
          do preuzimanja, zatim do potvrde uređaja (ACK) s istim brojem. Ponovi za CLOSE pa AUTO.
        </p>
        <p>
          Tri obrađene naredbe donose tri boda. Oba ručna cilja s pripadajućim izlazima i povratak na
          automatsko upravljanje donose još po bod. Odaberi „Spremi pokus”. Isječak zalijepi u Word i dopiši
          stanje simuliranog izlaza prije i nakon potvrde.
        </p>
      </section>
      <section>
        <h3 id="collection-step-3" tabIndex={-1}>
          3 · Objasni potvrdu
        </h3>
        <label>
          {httpQuestion} · 2 boda
          <select
            value={project.files[responseFile] ?? ''}
            onChange={(e) => save({ [responseFile]: e.target.value })}
          >
            <option value="">Odaberi odgovor</option>
            {answerChoices('V2.1', project).map((c) => (
              <option value={c.value} key={c.value}>
                {c.text}
              </option>
            ))}
          </select>
        </label>
        <label>
          Usporedi slanje, obradu i opažanje na sklopu. Zaključak čita nastavnik.
          <textarea
            maxLength={3000}
            value={project.files['zakljucak.txt'] ?? ''}
            onChange={(e) => save({ 'zakljucak.txt': e.target.value })}
          />
        </label>
      </section>
      <StationEvidence guide="v15" id="V2.1" edition={project.language === 'micropython' ? 'MicroPython' : 'Arduino'} />
    </article>
  );
}
