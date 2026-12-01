import { useState } from 'react';
import { fourthUrl, fourthYear } from './plan';
import type { PathId } from '../grade4/catalog';
export function FourthPlan({ path }: { path: PathId }) {
  const all = fourthYear(path),
    [kind, setKind] = useState('svi');
  const rows = all.filter((r) => kind === 'svi' || (kind === 'postaja') === (r.kind === 'postaja'));
  return (
    <section className="g4-panel">
      <h2>Godišnji slijed dvosata</h2>
      <p>
        {all.length} termina po 90 minuta · {all.filter((r) => r.kind !== 'postaja').length} u simulatoru i{' '}
        {all.filter((r) => r.kind === 'postaja').length} na školskoj postaji.
      </p>
      <label>
        Prikaži termine
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="svi">Cijela putanja</option>
          <option value="simulator">Simulator</option>
          <option value="postaja">Školska postaja</option>
        </select>
      </label>
      <ol className="year-list">
        {rows.map((r) => (
          <li key={r.id} value={r[path]}>
            <a href={fourthUrl(path, r)}>
              {r.id} · {r.title}
            </a>
            <small>
              {' '}
              · {r.kind === 'postaja' ? 'školska postaja' : r.kind === 'plc' ? 'PLC simulator' : 'simulator'}
            </small>
          </li>
        ))}
      </ol>
    </section>
  );
}
