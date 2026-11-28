import { useState } from 'react';
import { consecutiveSamples, type Action, type HttpView } from './httpLab';

export function TimingPanel({
  view,
  active,
  send,
}: {
  view: HttpView;
  active: boolean;
  send: (a: Action) => void;
}) {
  const [first, setFirst] = useState(''),
    [second, setSecond] = useState('');
  const triple = consecutiveSamples(view);
  const lastInput = view.recipe.actions
    .filter((a) => a.kind === 'input' && a.temperature !== undefined)
    .at(-1);
  return (
    <section className="http-timing">
      <h3>Vrijeme mjerenja na pločici</h3>
      {!view.marks.length ? (
        <p>Označi tri uzastopna uzorka. Svaki ima vlastiti broj i vrijeme uređaja.</p>
      ) : (
        <ol className="http-samples">
          {(triple ?? view.marks.slice(-3)).map((s) => (
            <li key={s.seq}>
              #{s.seq} · {s.time} ms
            </li>
          ))}
        </ol>
      )}
      <p>Od kasnijeg vremena oduzmi prethodno. Upiši oba razmaka u milisekundama.</p>
      <form
        className="http-controls"
        onSubmit={(e) => {
          e.preventDefault();
          send({ kind: 'intervals', first: Number(first), second: Number(second) });
        }}
      >
        <label>
          Prvi razmak (ms)
          <input
            type="number"
            min="0"
            max="120000"
            step="1"
            required
            value={first}
            onChange={(e) => setFirst(e.target.value)}
          />
        </label>
        <label>
          Drugi razmak (ms)
          <input
            type="number"
            min="0"
            max="120000"
            step="1"
            required
            value={second}
            onChange={(e) => setSecond(e.target.value)}
          />
        </label>
        <button disabled={!active || !triple || !first || !second}>Zabilježi izračun</button>
      </form>
      {view.calculation && (
        <small>
          Zabilježeno za #{view.calculation.seq.join(', #')} · {view.calculation.first} ms i{' '}
          {view.calculation.second} ms
        </small>
      )}
      {view.repeatRefresh && (
        <small>
          Dva osvježavanja · isti uzorak #{view.repeatRefresh.seq} u {view.repeatRefresh.time} ms
        </small>
      )}
      <h3>Temperatura senzora</h3>
      <p>
        U načinu AUTO zadaj 26,5 → 27 → 26,5 → 26 °C. Nakon svake promjene pomiči sat dok izlaz uređaja ne
        pokaže tu temperaturu.
      </p>
      <div className="http-controls">
        {[26.5, 27, 26].map((t) => (
          <button
            key={t}
            disabled={!active || view.stopped}
            onClick={() => send({ kind: 'input', temperature: t })}
          >
            {t.toLocaleString('hr-HR')} °C
          </button>
        ))}
        {lastInput?.kind === 'input' && (
          <span>Zadano {lastInput.temperature?.toLocaleString('hr-HR')} °C</span>
        )}
      </div>
      {!!view.thermal?.length && (
        <ul className="http-samples">
          {view.thermal.slice(-5).map((s) => (
            <li key={s.seq}>
              #{s.seq} · {s.temperature.toLocaleString('hr-HR')} °C · {s.open ? 'OPEN' : 'CLOSED'} · LED21{' '}
              {s.led ? 'svijetli' : 'ugašena'}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
