import React from 'react';
import { download } from '../project/archive';
import { auditCells, auditHeadings, auditMetrics, auditRows, lockAuditCsv, lockProbes,
  newLockAudit, recheckRoot, type LockAuditWork } from './lockAudit';

export function LockAuditWorkshop({ work, disabled, onChange }: {
  work?: LockAuditWork;
  disabled: boolean;
  onChange: (value: LockAuditWork) => void;
}) {
  const d = work ?? newLockAudit();
  const update = (patch: Partial<LockAuditWork>) => onChange({...d, ...patch});
  return <details>
    <summary>Radionica U6.2 · Tko smije očitati ili otključati bravu?</summary>
    <p>Svaka od šest proba počinje sa zaključanom bravom. Vrijeme služi za uparivanje istog zahtjeva u oba dnevnika.
      Promatrač smije očitati stanje, a operater smije i otključati. Za obje se uloge moraju podudarati ime usluge
      i poznati korijen povjerenja. Svi su modelirani certifikati unutar roka valjanosti.</p>
    <fieldset disabled={disabled}>
      <legend>Predvidi odluke nakon primjene pravila</legend>
      <div className="g4-scroll"><table><thead><tr>
        {['Proba', 'Uloga i radnja', 'Ime usluge', 'Korijen', 'Predviđanje'].map(c => <th key={c}>{c}</th>)}
      </tr></thead><tbody>{lockProbes.map((p, i) => <tr key={p.id}>
        <th scope="row">{p.id} · {p.time} s</th><td>{p.role} · {p.action}</td>
        <td>{p.nameMatches ? 'odgovara' : 'ne odgovara'}</td><td>{p.knownRoot ? 'poznat' : 'nepoznat'}</td>
        <td><select aria-label={'Predviđanje za ' + p.id} value={d.predictions[i]} disabled={i < d.A}
          onChange={event => update({predictions: d.predictions.map((v, j) => i === j
            ? event.target.value as LockAuditWork['predictions'][number] : v)})}>
          <option value="">Odaberi</option><option>Dopusti</option><option>Odbij</option>
        </select></td>
      </tr>)}</tbody></table></div>
    </fieldset>
    {(['A', 'B'] as const).map(mode => {
      const records = auditRows(d, mode);
      const next = lockProbes[d[mode]];
      const metrics = auditMetrics(records);
      return <section key={mode}>
        <h3>{mode === 'A' ? 'Pokus A · početna politika' : 'Pokus B · provjera identiteta i ovlasti'}</h3>
        <p>{mode === 'A' ? 'Početni model prihvaća svaki zahtjev. Usporedi odgovor korisniku i izlaz modela.'
          : 'Ponovi isti niz zahtjeva uz uključene provjere. Ako identitet ne prođe, zabilježi što se događa s provjerom ovlasti.'}</p>
        {next && <button type="button" disabled={disabled || (mode === 'A' ? !d.predictions[d.A] : d.A < lockProbes.length)}
          onClick={() => update({[mode]: d[mode] + 1})}>Izvedi {mode} · {next.id}</button>}
        {records.length > 0 && <div className="g4-scroll"><table><caption>Dnevnik {mode} · {records.length}/6 zapisa</caption>
          <thead><tr>{auditHeadings.map(c => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>{records.map(row => <tr key={row.probe.id}>{auditCells(row).map((cell, i) =>
            i === 0 ? <th scope="row" key={i}>{cell}</th> : <td key={i}>{cell}</td>)}</tr>)}</tbody>
        </table></div>}
        {records.length === lockProbes.length && <p>Nedopuštena otključavanja · {metrics.wrongUnlock}.
          {' '}Uspjele dopuštene radnje · {metrics.allowedSuccess}/{metrics.expectedAllowed}.
          {' '}Nedopuštena očitanja otkrivena iz odgovora · {metrics.wrongDisclosure}.</p>}
      </section>;
    })}
    <fieldset disabled={disabled || d.B < lockProbes.length}>
      <legend>Neovisna proba i usporedba</legend>
      <p>U T6 promijeni samo korijen povjerenja na poznat. Usporedi što korisnik može saznati i kakav je izlaz modela.</p>
      <button type="button" onClick={() => update({rechecked: true})}>Ponovi T6 s poznatim korijenom</button>
      {d.rechecked && <p role="status">T6 s poznatim korijenom · {recheckRoot().response}. Izlaz modela · zaključano.</p>}
      <label>Prva različita odluka u dnevnicima A i B
        <select value={d.marked} onChange={e => update({marked: e.target.value})}><option value="">Odaberi probu</option>
          {lockProbes.map(p => <option key={p.id}>{p.id}</option>)}</select>
      </label>
      <label>Usporedi razloge odbijanja u T2 i T5. Što o T6 saznaješ iz odgovora, a što iz izlaza?
        <textarea value={d.explanation} maxLength={2000} onChange={e => update({explanation: e.target.value})}/>
      </label>
    </fieldset>
    <button type="button" disabled={d.A + d.B === 0}
      onClick={() => download('U6_2_dnevnici.csv', lockAuditCsv(d), 'text/csv;charset=utf-8')}>Preuzmi izvedene probe (CSV)</button>
  </details>;
}
