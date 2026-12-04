import { TransferRoute } from './Transfer';
import { useState } from 'react';
import type { TrialSetup } from '../iotPracticum';
import type { RequestData } from '../drafts';
import type { WebMode, WebResult } from '../web-check';
import { InstrumentView, Readings, Scene, type Reading, type SceneTarget } from './Scene';

export type WebAction = { mode: WebMode; request?: RequestData; name: string };
function compact(data: unknown): string {
  if (data === undefined || data === null) return 'Bez tijela';
  if (Array.isArray(data)) return data.length ? 'Vraćeno zapisa: ' + data.length : 'Prazan popis (0 zapisa)';
  if (typeof data !== 'object') return String(data);
  const row = data as Record<string, unknown>;
  if (row.greska || row.razlog) return String(row.greska ?? row.razlog);
  if (row.id !== undefined)
    return (
      'ID ' +
      String(row.id) +
      (row.vrijednost !== undefined
        ? ' · ' +
          (typeof row.vrijednost === 'number' ? hr.format(row.vrijednost) : String(row.vrijednost)) +
          ' ' +
          (row.jedinica ?? '')
        : row.naziv
          ? ' · ' + row.naziv
          : '')
    );
  return Object.keys(row).join(', ') || 'Prazan objekt';
}
const hr = new Intl.NumberFormat('hr-HR', { maximumFractionDigits: 3 });
const requestOperations: Record<string, string> = {
  GET: 'Traženje zapisa',
  POST: 'Upis zapisa',
  PUT: 'Izmjena zapisa',
  PATCH: 'Izmjena zapisa',
  DELETE: 'Brisanje zapisa',
};
function StationScreen({
  view,
  mode,
  topic,
  request,
}: {
  view: WebResult;
  mode: WebMode;
  topic: string;
  request?: RequestData;
}) {
  const database = mode !== 'request';
  const table = ['I1', 'I4'].includes(topic) ? 'uredaji' : 'mjerenja';
  const payload = view.response?.tijelo;
  const source = database
    ? view.tables[table]?.rows
    : Array.isArray(payload)
      ? payload
      : payload && typeof payload === 'object' && view.response!.status < 400
        ? [payload]
        : undefined;
  if (!source) return null;
  const records = source.filter((r: unknown) => r && typeof r === 'object' && !Array.isArray(r));
  if (source.length && !records.length) return null;
  return (
    <section
      className="scene-screen"
      aria-label={database ? 'Pregled trajne tablice' : 'Prikaz odgovora kod klijenta'}
    >
      <header>
        {database ? 'Školska baza' : 'Zaslon klijenta'}
        <code>{database ? table : request?.putanja}</code>
      </header>
      {records.length ? (
        <ul>
          {records.slice(0, 3).map((r, i) => {
            const device = r.uredaj_id ?? (typeof r.uredaj === 'object' ? r.uredaj?.id : r.uredaj);
            const sample =
              typeof r.vrijednost === 'number'
                ? hr.format(r.vrijednost) + ' ' + (r.jedinica ?? '')
                : undefined;
            return (
              <li key={i}>
                <b>{r.id === undefined ? 'Zapis' : 'ID ' + String(r.id)}</b>
                <span>{sample ?? (typeof r.naziv === 'string' ? r.naziv : compact(r))}</span>
                <small>
                  {[
                    device,
                    typeof r.vrijeme === 'number' ? hr.format(r.vrijeme) + ' ms' : undefined,
                    typeof r.lokacija === 'string' ? r.lokacija : undefined,
                  ]
                    .filter((v) => typeof v === 'string' || typeof v === 'number')
                    .join(' · ')}
                </small>
              </li>
            );
          })}
        </ul>
      ) : (
        <p>{database ? 'Tablica je prazna.' : 'Za taj upit nema očitanja.'}</p>
      )}
      {records.length > 3 && <small>Prikazana prva 3 zapisa od {records.length} u ovom pregledu.</small>}
    </section>
  );
}
function changes(view: WebResult | undefined, table: string) {
  const counts = view?.counts?.[table];
  return counts ? `${counts.before} → ${counts.after}` : '—';
}
export function WebScene({
  target,
  setups,
  run,
  chosen,
  view,
  error,
  busy,
  currentRequest,
}: {
  target: SceneTarget;
  setups: TrialSetup[];
  run: (mode: WebMode, setup?: TrialSetup) => void;
  chosen?: WebAction;
  view?: WebResult;
  error: string;
  busy: boolean;
  currentRequest: RequestData;
}) {
  const [picked, select] = useState('0');
  const selection = picked === 'migrate' && !view?.migration.length ? 'inspect' : picked;
  const database = Number(target.id.split('.')[0].slice(1)) <= 5;
  const setup = setups[Number(selection)];
  const mode: WebMode =
    selection === 'inspect' || selection === 'migrate'
      ? selection
      : setup?.orm || (selection === 'own' && database)
        ? 'orm'
        : 'request';
  const request = setup?.request ?? currentRequest;
  const status = view?.response?.status;
  const displayedMode = chosen?.mode ?? mode;
  const displayedMethod = (chosen?.request ?? request).metoda;
  let route: [string, string, string];
  if (displayedMode === 'request') {
    route = ['Čvor ili klijent', 'Školski API', requestOperations[displayedMethod] ?? 'Rad sa zapisom'];
  } else if (displayedMode === 'inspect') {
    route = ['Spremljena SQLite baza', 'Čitanje tablica', 'Pregled na zaslonu'];
  } else if (displayedMode === 'migrate') {
    route = ['Novi model', 'Izmjena sheme', 'SQLite baza'];
  } else {
    route = ['Program postaje', 'ORM · rad s objektima', 'SQLite baza'];
  }
  const readings: Reading[] = chosen
    ? [
        [
          chosen.mode === 'request' ? 'Klijent poslao' : 'Radnja na postaji',
          chosen.mode === 'request' && chosen.request
            ? chosen.request.metoda + ' ' + chosen.request.putanja
            : chosen.name,
        ],
        ['Uređaji prije → poslije', changes(view, 'uredaji')],
        ['Mjerenja prije → poslije', changes(view, 'mjerenja')],
      ]
    : [];
  let outcome = 'Postaja čeka pokus';
  if (chosen) {
    if (chosen.mode === 'request') outcome = `Odgovor klijentu · HTTP ${status ?? '—'}`;
    if (chosen.mode === 'orm') outcome = 'Rezultat programa · ' + compact(view?.response?.tijelo);
    if (chosen.mode === 'inspect')
      outcome = view?.migration.length
        ? 'Baza otvorena · model traži migraciju'
        : 'Baza otvorena · model odgovara shemi';
    if (chosen.mode === 'migrate') outcome = 'Primijenjena migracija · baza otvorena';
  }
  return (
    <Scene target={target}>
      <div className="scene-choice">
        <label>
          Pokus na postaji
          <select value={selection} onChange={(e) => select(e.target.value)}>
            {setups.map((s, i) => (
              <option value={i} key={s.label}>
                {s.label}
              </option>
            ))}
            {!target.station && (
              <option value="own">{database ? 'Moj program u pokus.ts' : 'Moj zahtjev iz klijenta'}</option>
            )}
            <option value="inspect">Ponovno otvori bazu</option>
            {view?.migration.length ? <option value="migrate">Primijeni najavljenu migraciju</option> : null}
          </select>
        </label>
        <button type="button" className="primary" disabled={busy} onClick={() => run(mode, setup)}>
          Izvedi na postaji
        </button>
      </div>
      {mode === 'request' && (
        <p className="scene-packet">
          <b>Pripremljena poruka</b>{' '}
          <code>
            {request.metoda} {request.putanja}
          </code>
          {request.tekst && <code>{request.tekst}</code>}
        </p>
      )}
      <TransferRoute
        active={!!chosen && !error}
        stopped={!!chosen && !error && chosen.mode === 'request' && (status ?? 0) >= 400}
        nodes={route}
      />
      {error ? (
        <p className="g4-alert" role="alert">
          {error}
        </p>
      ) : chosen ? (
        <>
          <InstrumentView
            kind="storage"
            text={outcome}
            detail={chosen.mode === 'request' ? compact(view?.response?.tijelo) : 'Lokalna SQLite baza'}
            on={typeof status === 'number' ? status < 400 : true}
          />
          <Readings items={readings} />
          {view && (
            <StationScreen
              view={view}
              mode={chosen.mode}
              topic={target.id.split('.')[0]}
              request={chosen.request}
            />
          )}
          {view?.response?.tijelo !== undefined && (
            <details>
              <summary>
                {chosen.mode === 'orm' ? 'Povratna vrijednost programa' : 'Tijelo odgovora klijentu'}
              </summary>
              <pre>{JSON.stringify(view.response.tijelo, null, 2)}</pre>
            </details>
          )}
          {!!view?.migration.length && (
            <details>
              <summary>Predložena promjena tablica</summary>
              <pre>{view.migration.join('\n')}</pre>
            </details>
          )}
        </>
      ) : (
        <>
          <p className="scene-empty">
            Odaberi pokus. Usporedi što program vraća s brojem redaka koje je spremio.
          </p>
          {view?.counts && (
            <Readings
              items={[
                ['Uređaji u otvorenoj bazi', String(view.counts.uredaji?.after ?? '—')],
                ['Mjerenja u otvorenoj bazi', String(view.counts.mjerenja?.after ?? '—')],
              ]}
            />
          )}
        </>
      )}
    </Scene>
  );
}
