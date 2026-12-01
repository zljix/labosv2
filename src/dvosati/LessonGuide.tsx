import { lessons, phases, steps, type PilotId } from './guide';

export function Guide({ id }: { id: PilotId }) {
  const s = steps[id],
    l = lessons[id];
  return (
    <section>
      <h3>Tijek dvosata · 90 min</h3>
      <p>{s[0]}</p>
      <ol>
        {[
          l.title + ' Zapiši predviđanje prije pokretanja.',
          s[1],
          s[2],
          s[3],
          l.proof + ' U zaključku navedi koji redak ili mjerenje podupire tvoje objašnjenje.',
        ].map((t, i) => (
          <li key={i}>
            <strong>{phases[i]}</strong> · {t}
          </li>
        ))}
      </ol>
      <p>
        <small>
          Izvorni sati: {l.hours.join(' + ')}. V označuje vođeni uvod, R označuje praktični rad, a P pojedinačnu provjeru.
        </small>
      </p>
    </section>
  );
}
