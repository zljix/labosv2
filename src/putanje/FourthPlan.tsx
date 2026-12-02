import { useState } from 'react';
import { fourthUrl, fourthYear } from './plan';
import type { PathId } from '../grade4/catalog';

function searchable(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
}

function initialFilters(key: string) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    return {
      query: typeof saved?.query === 'string' ? saved.query : '',
      kind: ['simulator', 'postaja'].includes(saved?.kind) ? String(saved.kind) : 'svi',
    };
  } catch {
    return {query: '', kind: 'svi'};
  }
}

export function FourthPlan({ path }: { path: PathId }) {
  const all = fourthYear(path);
  const key = 'labos/plan/' + path;
  const [filters, setFilters] = useState(() => initialFilters(key));
  const {kind, query} = filters;
  const words = searchable(query.trim()).split(/\s+/).filter(Boolean);
  function update(next: typeof filters) {
    setFilters(next);
    try { sessionStorage.setItem(key, JSON.stringify(next)); } catch { /* The filters still work in memory. */ }
  }
  const rows = all.filter(r => {
    if (kind !== 'svi' && (kind === 'postaja') !== (r.kind === 'postaja')) return false;
    const name = searchable(r.id + ' ' + r.title);
    return words.every(w => /^\d+$/.test(w) ? String(r[path]) === w : name.includes(w));
  });
  const filtered = words.length > 0 || kind !== 'svi';
  return (
    <section className="g4-panel">
      <h2>Godišnji slijed dvosata</h2>
      <p>
        {all.length} termina po 90 minuta · {all.filter((r) => r.kind !== 'postaja').length} u simulatoru i{' '}
        {all.filter((r) => r.kind === 'postaja').length} na školskoj postaji.
      </p>
      <div className="g4-plan-filters">
        <label>Pronađi dvosat
          <input type="search" value={query} placeholder="Oznaka, naslov ili redni broj"
            onChange={e => update({kind, query: e.target.value})}/>
        </label>
        <label>Prikaži termine
          <select value={kind} onChange={e => update({query, kind: e.target.value})}>
            <option value="svi">Cijela putanja</option>
            <option value="simulator">Simulator</option>
            <option value="postaja">Školska postaja</option>
          </select>
        </label>
      </div>
      <div role="status">{filtered && (rows.length ? 'Pronađeni termini · ' + rows.length + ' od ' + all.length : 'Nema termina koji odgovaraju odabiru.')}</div>
      {filtered && <button onClick={() => update({query:'', kind:'svi'})}>Prikaži sve termine</button>}
      <ol className="year-list">
        {rows.map(r => (
          <li key={r.id} value={r[path]}>
            <a href={fourthUrl(path, r)}>
              <span><b>{r.id}</b> · {r.title}</span>
              <small>{r.kind === 'postaja' ? 'školska postaja' : r.kind === 'plc' ? 'PLC simulator' : 'simulator'}</small>
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}
