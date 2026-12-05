import { History, Scene, useLessonScene } from './context/Scene';
import { RequestOutcome } from './context/Transfer';
import { useState } from 'react';
import { criteriaFor } from './rubrics.js';
import { assessHumidity, replayTrials, trialLimit, type Trial } from './humidity';
import type { Draft } from './drafts';

export default function HumidityLab({
  draft,
  change,
  disabled,
}: {
  draft: Draft;
  change: (patch: Partial<Draft>) => void;
  disabled: boolean;
}) {
  const target = useLessonScene();
  const trials = draft.trials ?? [],
    rows = replayTrials(trials),
    last = rows.at(-1);
  const [method, setMethod] = useState<Trial['method']>('POST');
  const [value, setValue] = useState('65'),
    [status, setStatus] = useState(''),
    [count, setCount] = useState('');
  const valid =
    value.trim() !== '' &&
    Number.isFinite(Number(value)) &&
    (method === 'POST' || (Number.isSafeInteger(Number(value)) && Number(value) > 0)) &&
    status !== '' &&
    count !== '' &&
    Number.isInteger(Number(count)) &&
    Number(count) >= 0 &&
    Number(count) <= trialLimit;
  const results = assessHumidity(trials, draft.interpretation);
  const form = (<form
          onSubmit={(e) => {
            e.preventDefault();
            if (disabled || !valid || trials.length >= trialLimit) return;
            change({
              trials: [
                ...trials,
                {
                  method,
                  value: Number(value),
                  predictedStatus: Number(status),
                  predictedCount: Number(count),
                },
              ],
            });
            setStatus('');
            setCount('');
          }}
        >
          <fieldset disabled={disabled || trials.length >= trialLimit}>
            <legend>Zahtjev i predviđanje</legend>
            <label>
              Radnja
              <select
                value={method}
                onChange={(e) => {
                  setMethod(e.target.value as Trial['method']);
                  setValue('');
                  setStatus('');
                  setCount('');
                }}
              >
                <option value="POST">Čvor · pošalji mjerenje (POST)</option>
                <option value="GET">Preglednik · dohvati mjerenje (GET)</option>
              </select>
            </label>
            <label>
              {method === 'POST' ? 'Relativna vlaga (%)' : 'ID spremljenog uzorka'}
              <input
                type="number"
                step={method === 'POST' ? 'any' : 1}
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </label>
            <label>
              Očekivani HTTP status
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">Odaberi status</option>
                {[200, 201, 400, 404].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Očekivani broj zapisa nakon zahtjeva
              <input
                type="number"
                min="0"
                max={trialLimit}
                value={count}
                onChange={(e) => setCount(e.target.value)}
              />
            </label>
            <button disabled={!valid}>Izvedi zahtjev</button>
          </fieldset>
        </form>);
  const scene = target && <Scene target={target}>
    <p>Predvidi status odgovora i broj zapisa prije slanja. Za vlagu su dopuštene vrijednosti od 0 do 100 %.</p>
    <div id="g4-pokus" tabIndex={-1}>{form}</div>
    <History rows={rows} label="Zahtjev">{r => <RequestOutcome method={r.method} status={r.status} count={r.count}
      message={r.method === 'POST' ? r.value + ' %' : 'ID ' + r.value}
      record={r.id === undefined ? '—' : `ID ${r.id} · ${r.humidity} %`}/>}</History>
  </Scene>;
  if (target?.station) return scene;
  return (
    <>
      <section className="g4-panel">
        <h2>Tijek dvosata</h2>
        <ol>
          <li>
            <b>0–10 min · Predviđanje.</b> Čvor šalje relativnu vlagu. Poslužitelj sprema vrijednosti od 0 do
            100 % uključivo. Koje vrijednosti očekuješ na granicama? Zapiši pretpostavku u zapisnik.
          </li>
          <li>
            <b>10–25 min · Prvo mjerenje.</b> POST šalje uzorak, a GET čita spremljeni uzorak prema njegovoj
            oznaci (ID). Kod 201 znači da je zapis stvoren, 200 da je pronađen, 400 da zahtjev nije valjan, a
            404 da traženi zapis ne postoji. Pošalji 65 % i pronađi ID u odgovoru.
          </li>
          <li>
            <b>25–50 min · Ispitivanje granica.</b> Na papiru ili u zapisniku nacrtaj tablicu za 0 %, 100 % i
            101 %. Popuni očekivanja pa zasebno pošalji sve tri vrijednosti. Prije svakog zahtjeva predvidi
            status i ukupan broj zapisa nakon odgovora. Ako se predviđanje razlikuje od ishoda, pronađi prvi
            takav redak i objasni razliku. Na kraju prvog sata provjeri potvrdu spremanja.
          </li>
          <li>
            <b>50–75 min · Samostalni pokus.</b> Ispitaj još jednu negativnu vrijednost po izboru. Zatim u
            pregledniku zatraži jedno ranije prihvaćeno mjerenje. Usporedi ID i vlagu s prvim odgovorom za taj
            zapis. Ispitaj kako razlikuješ neprihvatljivu vrijednost od zahtjeva za čitanje nepostojećeg ID-a.
            U zaključku navedi odgovor usluge za oba slučaja.
          </li>
          <li>
            <b>75–90 min · Zaključak i predaja.</b> Navedi dva retka dnevnika koja pokazuju što se događa sa
            starim zapisima nakon odbijanja. Obrazloži zaključak, pregledaj rubriku i predaj rad.
          </li>
        </ol>
      </section>
      <section className="g4-panel">
        <h2 id={target ? undefined : "g4-pokus"} tabIndex={-1}>Čvor i klijentski preglednik</h2>
        {target ? scene : form}
        {trials.length >= trialLimit && <p>Dnevnik je pun. Spremi zapisnik i dovrši zaključak.</p>}
        <h3 id="g4-rezultat" tabIndex={-1}>Odgovor poslužitelja</h3>
        <p role="status">
          {last
            ? 'HTTP ' +
              last.status +
              ' · spremljeni zapisi: ' +
              last.count +
              (last.id
                ? ' · ID ' + last.id + ' · ' + last.humidity + ' %'
                : last.status === 400
                  ? ' · Vlaga je izvan raspona.'
                  : ' · ID nije pronađen.')
            : 'Poslužitelj čeka prvi zahtjev. Broj zapisa je 0.'}
        </p>
        {last && (
          <details open>
            <summary>Zahtjev i odgovor u HTTP dnevniku</summary>
            <pre>
              {last.method === 'POST'
                ? 'POST /mjerenja\n' + JSON.stringify({ vlaga: last.value, jedinica: '%' }, null, 2)
                : 'GET /mjerenja/' + last.value}
            </pre>
            <pre>
              {'HTTP ' +
                last.status +
                '\n' +
                JSON.stringify(
                  last.id === undefined
                    ? {
                        poruka:
                          last.status === 400 ? 'Vlaga mora biti od 0 do 100 %.' : 'Uzorak nije pronađen.',
                      }
                    : { id: last.id, vlaga: last.humidity, jedinica: '%' },
                  null,
                  2,
                )}
            </pre>
          </details>
        )}
        {!!rows.length && (
          <div style={{ overflowX: 'auto' }}>
            <table>
              <caption>Dnevnik zahtjeva</caption>
              <thead>
                <tr>
                  {[
                    'Red',
                    'Zahtjev',
                    'Predviđeni status / broj',
                    'HTTP',
                    'Zapisi prije → poslije',
                    'ID / vlaga',
                  ].map((s) => (
                    <th key={s}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>
                      {r.method}{' '}
                      {r.method === 'POST' ? '/mjerenja · ' + r.value + ' %' : '/mjerenja/' + r.value}
                    </td>
                    <td>
                      {r.predictedStatus} / {r.predictedCount}
                    </td>
                    <td>{r.status}</td>
                    <td>
                      {r.before} → {r.count}
                    </td>
                    <td>{r.id ? r.id + ' / ' + r.humidity + ' %' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="g4-panel">
        <h2>Samoprovjera · 10 bodova</h2>
        <label>
          Što pokazuje ponovni dohvat nakon odbijanja?
          <select
            disabled={disabled}
            value={draft.interpretation}
            onChange={(e) => change({ interpretation: e.target.value })}
          >
            <option value="">Odaberi tumačenje svojih mjerenja</option>
            <option value="replaced">Raniji zapis sadrži posljednju poslanu vlagu.</option>
            <option value="retained">Raniji zapis zadržao je svoj ID i vlagu.</option>
            <option value="removed">Raniji je zapis uklonjen.</option>
          </select>
        </label>
        <ul>
          {criteriaFor('Z5.3').map((c, i) => (
            <li key={c.id}>
              <b>
                {results[i].pass ? 'Ostvareno' : 'Za provjeriti'} · {c.maxPoints} b.
              </b>{' '}
              {c.description}
            </li>
          ))}
        </ul>
        <p>Nastavnik u predanom zapisniku pregledava obrazloženje i retke dnevnika na koje se pozivaš.</p>
      </section>
    </>
  );
}
