import { useState, useEffect } from 'react';
import { checkApi, compileProgram, type WebMode, type WebResult } from './web-check';
import {defaultClientLabels, type ClientLabels, type RequestData} from './drafts';
import {capture} from './experiments';
import type { WorkProps } from './ScenarioLab';

const exampleBody = '{"uredaj":"P1","vrijednost":24.5,"jedinica":"°C","vrijeme":1000}';

export default function WebLab({ draft: d, change, run, busy, editClient, recordHttp }: WorkProps & {editClient?: boolean; recordHttp?: boolean}) {
  const [view, setView] = useState<WebResult>(),
    [notice, setNotice] = useState(''),
    [file, setFile] = useState<'model' | 'api' | 'orm'>(Number(d.unit.slice(1)) <= 5 ? 'orm' : 'api');
  const [device, setDevice] = useState('P1'),
    [temp, setTemp] = useState(24.5),
    [time, setTime] = useState(1000);
  useEffect(() => {
    let active = true;
    compileProgram(d, 'inspect')
      .then((r) => {
        if (active) setView(r);
      })
      .catch((e) => {
        if (active) setNotice(e.message);
      });
    return () => {
      active = false;
    };
  }, []); // Initial inspection is read-only. Actions below explicitly refresh the preview.
  const last = d.logs.at(-1);
  function invalidateResponse() {
    return last?.currentProgram ? {logs: [...d.logs.slice(0, -1), {...last, currentProgram: false}]} : {};
  }
  const doWork = (mode: WebMode, request: RequestData = d.request) =>
    run(async () => {
      let result: WebResult;
      try {
        result = await compileProgram(d, mode, request);
      } catch (error) {
        if (recordHttp) {
          change(invalidateResponse());
          setNotice(error instanceof Error ? error.message : 'Slanje nije uspjelo.');
        }
        throw error;
      }
      setView(result);
      setNotice(
        mode === 'migrate'
          ? 'Migracija primijenjena.'
          : mode === 'inspect'
            ? 'Spremljena baza ponovno je otvorena.'
            : 'Pokus izveden.',
      );
      const log = result.response
        ? {
            request: mode === 'orm' ? { metoda: 'ORM', putanja: 'pokus.ts', tekst: '' } : request,
            response: result.response,
            ...(recordHttp && mode === 'request' && {currentProgram: true}),
          }
        : undefined;
      const schema = (r: WebResult) =>
        Object.entries(r.tables)
          .map(
            ([name, t]) =>
              name +
              ' (' +
              t.columns.map((c) => c.name).join(', ') +
              ') · ' +
              JSON.stringify(t.rows.slice(0, 20)),
          )
          .join('\n')
          .slice(0, 8000);
      const evidence = [...(d.evidence ?? [])];
      if (mode === 'migrate' && view)
        evidence.push(
          'Prije migracije\n' + schema(view) + '\nSQL\n' + view.migration.join('\n').slice(0, 8000),
        );
      evidence.push((mode === 'migrate' ? 'Nakon migracije' : 'Stanje nakon pokusa') + '\n' + schema(result));
      change({
        bytes: result.bytes,
        request,
        evidence: evidence.slice(-16),
        checks: [],
        logs: log ? [...d.logs, log].slice(-100) : d.logs,
        ...(recordHttp && mode === 'migrate' && invalidateResponse()),
      });
    });
  const field = (k: keyof RequestData, v: string) => change({ request: { ...d.request, [k]: v } });
  const req = d.request,
    response = last?.response;
  const canRecord = last?.currentProgram === true && last.request.metoda === req.metoda &&
    last.request.putanja === req.putanja && last.request.tekst === req.tekst;
  const databaseLesson = Number(d.unit.slice(1)) <= 5;
  const labels = d.clientLabels ?? defaultClientLabels;
  const responseKind = !response || response.status >= 400 ? 'error'
    : Array.isArray(response.tijelo) ? (response.tijelo.length ? 'list' : 'empty') : 'object';
  return (
    <>
      <section className="g4-panel">
        <h2 id="g4-pokus" tabIndex={-1}>Čvor ESP32 i HTTP klijent</h2>
        <p>
          Postavi mjerenje na čvoru ili u klijentu sastavi vlastiti zahtjev. Poziv obrađuje kod iz datoteke{' '}
          <code>api.ts</code>.
        </p>
        <fieldset disabled={busy}>
          <legend>Simulirano mjerenje čvora</legend>
          <div className="g4-fields">
            <label>
              Uređaj
              <select value={device} onChange={(e) => setDevice(e.target.value)}>
                <option>P1</option>
                <option>P2</option>
              </select>
            </label>
            <label>
              Temperatura · °C
              <input type="number" step=".1" value={temp} onChange={(e) => setTemp(Number(e.target.value))} />
            </label>
            <label>
              Vrijeme · ms
              <input type="number" value={time} onChange={(e) => setTime(Number(e.target.value))} />
            </label>
          </div>
          <button
            onClick={() => {
              doWork('request', {
                metoda: 'POST',
                putanja: '/mjerenja',
                tekst: JSON.stringify(
                  { uredaj: device, vrijednost: temp, jedinica: '°C', vrijeme: time },
                  null,
                  2,
                ),
              });
              setTime(time + 1000);
            }}
          >
            Pošalji mjerenje s čvora
          </button>
        </fieldset>
        <fieldset disabled={busy}>
          <legend>Ispitni klijent</legend>
          {recordHttp && <ol>
            <li>Učitaj početni primjer ili svoj prethodni projekt. Tipkom „Dohvati mjerenja” pronađi ID jednog zapisa.</li>
            <li>Za pokus A odaberi GET i upiši putanju s tim ID-om, primjerice <code>/mjerenja/1</code>. Ostavi tijelo prazno, pošalji zahtjev i zabilježi odgovor.</li>
            <li>Za pokus B pripremi POST na <code>/mjerenja</code>. Pošalji novo mjerenje, zabilježi odgovor 201 i pročitaj novi ID.</li>
            <li>Ponovi GET za stari i novi ID. U zapisniku usporedi uređaj, vrijednost, jedinicu i vrijeme obaju mjerenja.</li>
          </ol>}
          <div className="g4-fields">
            <label>
              HTTP metoda
              <select value={req.metoda} onChange={(e) => field('metoda', e.target.value)}>
                {['GET', 'POST', 'PUT', 'DELETE'].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label>
              Putanja zahtjeva
              <input value={req.putanja} onChange={(e) => field('putanja', e.target.value)} />
            </label>
          </div>
          <label>
            Tijelo zahtjeva (JSON)
            <textarea spellCheck={false} value={req.tekst} onChange={(e) => field('tekst', e.target.value)} />
          </label>
          {recordHttp && <div>
            <p>Za POST upiši temperaturu kao broj s decimalnom točkom, primjerice <code>24.5</code>. Navodnici bi je pretvorili u tekst.</p>
            <pre>{exampleBody}</pre>
            <button onClick={() => change({request: {metoda: 'POST', putanja: '/mjerenja', tekst: exampleBody}})}>Umetni primjer za POST</button>
          </div>}
          <div className="g4-actions">
            <button className="primary" onClick={() => doWork('request')}>
              Pošalji zahtjev
            </button>
            <button onClick={() => doWork('request', { metoda: 'GET', putanja: '/mjerenja', tekst: '' })}>
              Dohvati mjerenja
            </button>
            <button
              onClick={() =>
                run(async () => {
                  change({ checks: await checkApi(d) });
                  setNotice('Provjera je završila na zasebnoj bazi.');
                })
              }
            >
              Provjeri na zasebnoj bazi
            </button>
          </div>
        </fieldset>
        {editClient && <fieldset disabled={busy}><legend>Prikaz odgovora u klijentu</legend>
          <p>Upiši poruku koju klijent treba prikazati za svaki oblik odgovora. Isprobaj svaku poruku slanjem odgovarajućeg zahtjeva.</p>
          {(Object.entries({object:'Jedan zapis',list:'Niz sa zapisima',empty:'Prazan niz',error:'HTTP pogreška'}) as [keyof ClientLabels,string][]).map(([k,label]) =>
            <label key={k}>{label}<input maxLength={100} value={labels[k]} onChange={e=>change({clientLabels:{...labels,[k]:e.target.value}})}/></label>)}
        </fieldset>}
        {!databaseLesson && !response && <p id="g4-rezultat" tabIndex={-1}>Pošalji zahtjev za prikaz odgovora.</p>}
        {response && (
          <div id={databaseLesson ? undefined : "g4-rezultat"} tabIndex={-1} className="g4-response">
            <strong>Odgovor {response.status}</strong>
            {(editClient || d.clientLabels) && <p>{labels[responseKind]}</p>}
            <pre>{JSON.stringify(response.tijelo ?? null, null, 2)}</pre>
          </div>
        )}
        {recordHttp && <section aria-label="Bilježenje HTTP pokusa">
          <div className="g4-actions">
            {(['A', 'B'] as const).map(slot => <button key={slot} disabled={busy || !canRecord}
              onClick={() => change({experiments: {...d.experiments, [slot]: capture(d, response)}})}>
              {d.experiments?.[slot] ? 'Zamijeni pokus ' : 'Zabilježi pokus '}{slot}
            </button>)}
          </div>
          <div role="status">
            {!canRecord && <p>{last ? 'Za bilježenje pošalji trenutačni zahtjev s trenutačnim programom.' : 'Pošalji zahtjev da možeš zabilježiti njegov odgovor.'}</p>}
            {(['A', 'B'] as const).map(slot => {
              const saved = d.experiments?.[slot];
              if (saved?.kind !== 'web') return <p key={slot}>Pokus {slot} · prazan</p>;
              const title = 'Pokus ' + slot + ' · ' + saved.request.metoda + ' ' + saved.request.putanja;
              if (!saved.response) return <p key={slot}>{title}</p>;
              return <details key={slot}>
                <summary>{title} → HTTP {saved.response.status}</summary>
                <pre>{JSON.stringify(saved.response.tijelo ?? null, null, 2)}</pre>
              </details>;
            })}
          </div>
        </section>}
        {d.logs.length > 0 && (
          <details>
            <summary>Dnevnik zahtjeva ({d.logs.length})</summary>
            <ol>
              {d.logs.map((l, i) => (
                <li key={i}>
                  <b>
                    {l.request.metoda} {l.request.putanja} → {l.response.status}
                  </b>
                  <pre>
                    {l.request.tekst}
                    {'\n'}
                    {JSON.stringify(l.response.tijelo ?? null)}
                  </pre>
                </li>
              ))}
            </ol>
          </details>
        )}
      </section>
      <section className="g4-panel">
        <h2>Program postaje</h2>
        <label>
          Datoteka
          <select aria-label="Datoteka" value={file} onChange={(e) => setFile(e.target.value as typeof file)}>
            <option value="model">model.ts · klase i mapiranje</option>
            <option value="api">api.ts · rute i DTO</option>
            <option value="orm">pokus.ts · rad s objektima</option>
          </select>
        </label>
        <label>
          Izvor programa
          <textarea
            className="g4-code"
            spellCheck={false}
            disabled={busy}
            value={d[file]}
            onChange={(e) => change({ [file]: e.target.value, checks: [], ...(recordHttp && invalidateResponse()) })}
          />
        </label>
        <div className="g4-actions">
          <button disabled={busy} onClick={() => doWork('orm')}>
            Pokreni pokus ORM-a
          </button>
          <button disabled={busy} onClick={() => doWork('inspect')}>
            Ponovno otvori bazu i pregledaj migraciju
          </button>
          {Boolean(view?.migration.length) && (
            <button disabled={busy} onClick={() => doWork('migrate')}>
              Primijeni migraciju
            </button>
          )}
        </div>
        {view?.migration.length ? <pre>{view.migration.join('\n')}</pre> : null}
        <p role="status">{notice}</p>
      </section>
      <section className="g4-panel">
        <h2 id={databaseLesson ? "g4-rezultat" : undefined} tabIndex={-1}>SQLite baza pokusa</h2>
        {!view ? (
          <p>Otvaranje baze…</p>
        ) : (
          Object.entries(view.tables).map(([name, t]) => (
            <div key={name}>
              <h3>
                {name} · {t.rows.length} prikazanih redaka
              </h3>
              <p>{t.columns.map((c) => c.name + ' (' + c.type + ')').join(' · ')}</p>
              {t.foreignKeys.map((k) => (
                <p key={k.from}>
                  Strani ključ {k.from} → {k.table}.{k.to}
                </p>
              ))}
              {!!t.rows.length && (
                <div className="g4-scroll">
                  <table>
                    <thead>
                      <tr>
                        {t.columns.map((c) => (
                          <th key={c.name}>{c.name}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {t.rows.map((r, i) => (
                        <tr key={i}>
                          {t.columns.map((c) => (
                            <td key={c.name}>{String(r[c.name] ?? '—')}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))
        )}
      </section>
    </>
  );
}
