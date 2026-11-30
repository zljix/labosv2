import { useMemo, useState } from 'react';
import { CollectionDownload } from '../lessons/CollectionDownload';
import { APP_VERSION, appAsset } from '../platform/assets';
import { BlockDrawing, LadderDrawing } from './Diagrams';
import { referenceProgram, referenceWires } from './exercises';
import { jackByTag } from './panel';
import { planFor } from './lessonPlan';
import { protocols, runPilot, type PilotId } from './pilot';
import type { Language } from './program';
import { plcUrl } from './project';
import { packingTransfer, siemensHelp, simulatorSetup, softComfort } from './softComfort';

export function pilotUrl(exercise: string, language: Language) {
  const protocol = protocols.find((p) => p.id === exercise) ?? protocols[0];
  const url = plcUrl(protocol.id, language);
  url.searchParams.set('pilot', '1');
  return url;
}

export default function Pilot({ initial, language }: { initial: string; language: Language }) {
  const [selected, select] = useState<PilotId>(
    () => (protocols.find((p) => p.id === initial) ?? protocols[0]).id,
  );
  const [diagramLanguage, showLanguage] = useState(language);
  const protocol = protocols.find((p) => p.id === selected)!;
  const recipe = softComfort[selected];
  const plan = planFor(selected);
  const reference = useMemo(() => referenceProgram(selected), [selected]);
  const traces = useMemo(
    () => ({
      LAD: runPilot(protocol, 'LAD', reference),
      FBD: runPilot(protocol, 'FBD', reference),
    }),
    [protocol, reference],
  );
  const signals = protocol.signals.join(' · ');
  const count = traces.LAD.reduce((total, section) => total + section.rows.length, 0);
  const failures = traces.LAD.flatMap((section, s) =>
    section.rows.flatMap((row, i) =>
      (['LAD', 'FBD'] as const)
        .filter((lang) => !traces[lang][s].rows[i].matches)
        .map((lang) => lang + ' · ' + section.title + ' · ciklus ' + row.cycle),
    ),
  );
  const file = 'Zapisnik_PLC_R4_' + diagramLanguage + '.docx';
  const embedded = document.querySelector<HTMLLinkElement>('link[data-plc-pilot="' + diagramLanguage + '"]');
  function change(id: PilotId, lang: Language) {
    select(id);
    showLanguage(lang);
    history.replaceState(history.state, '', pilotUrl(id, lang));
  }
  return (
    <main className="plc-app plc-pilot">
      <header className="plc-top">
        <a href={plcUrl(selected).href}>← PLC panel</a>
        <strong>Panel P01</strong>
        <span className="plc-pilot-version">Labosv2 {APP_VERSION}</span>
      </header>
      <section className="plc-section">
        <h1>Usporedni pokusi za postaju P01</h1>
        <p>
          U svakom pokusu Labos izvodi ogledni LAD i FBD na istom spoju. Ponovi radnje u LOGO!Soft Comfortu i
          na postaji P01 te upiši svoja očitanja u zapisnik.
        </p>
        <div className="plc-actions">
          <label>
            Pokus za usporedbu
            <select value={selected} onChange={(e) => change(e.target.value as PilotId, diagramLanguage)}>
              {protocols.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} · {p.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Jezik dijagrama i zapisnika
            <select value={diagramLanguage} onChange={(e) => change(selected, e.target.value as Language)}>
              <option>LAD</option>
              <option>FBD</option>
            </select>
          </label>
          <div className="plc-pilot-download">
            <CollectionDownload href={embedded?.href ?? appAsset('pokusi/plc-r4/' + file)} filename={file}>
              Preuzmi Word za {diagramLanguage}
            </CollectionDownload>
          </div>
        </div>
        <p className="plc-hint">Zapisnik obuhvaća sva četiri pokusa i pojedinačnu praktičnu provjeru L4.</p>
      </section>
      <section className="plc-section" aria-label="Odabrani pokus">
        <a className="plc-example-link" href={plcUrl(selected, diagramLanguage, true).href} target="_blank" rel="noopener">Isprobaj ulaze na panelu ↗</a>
        <h2>
          {protocol.id} · {protocol.title}
        </h2>
        <p>Ovaj usporedni pokus pripada vježbi {plan.number} koja traje {plan.minutes} minuta.</p>
        <p>{protocol.purpose}</p>
        <p>{protocol.readout}</p>
        <details key={selected + diagramLanguage}>
          <summary>Ogledni spoj i {diagramLanguage} dijagram</summary>
          <div className="plc-canvas">
            {diagramLanguage === 'LAD' ? (
              <LadderDrawing rungs={reference.lad} />
            ) : (
              <BlockDrawing blocks={reference.fbd} />
            )}
          </div>
          <table className="plc-table">
            <caption>Spojne priključnice i stezaljke P01</caption>
            <thead>
              <tr>
                <th>Od</th>
                <th>Do</th>
              </tr>
            </thead>
            <tbody>
              {referenceWires(selected).map(([a, b]) => (
                <tr key={a + b}>
                  <td>
                    {a} · {jackByTag.get(a)?.terminal}
                  </td>
                  <td>
                    {b} · {jackByTag.get(b)?.terminal}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
        <details key={'comfort-' + selected + diagramLanguage} className="plc-comfort">
          <summary>Izrada u LOGO!Soft Comfortu · {diagramLanguage}</summary>
          <p>{simulatorSetup(diagramLanguage)}</p>
          <h3>Ulazi simulacije</h3>
          <p>{recipe.inputs}</p>
          <h3>Izrada programa</h3>
          <ol>
            {recipe[diagramLanguage].map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
          {selected === 'PLC10' && (
            <>
              <h3>Brojilo, memorija i TDE</h3>
              {packingTransfer.map((item) => (
                <p key={item}>{item}</p>
              ))}
            </>
          )}
          <h3>Što očitati</h3>
          <p>{recipe.check}</p>
          <a href={siemensHelp} target="_blank" rel="noreferrer">
            Siemensov priručnik za LOGO!Soft Comfort 8.4 (PDF)
          </a>
        </details>
        <p role="status" className={failures.length ? 'plc-fault' : 'plc-pilot-result'}>
          {failures.length
            ? 'Prvo odstupanje u Labosu · ' + failures[0]
            : 'LAD i FBD odgovaraju očekivanim vrijednostima u svih ' + count + ' koraka.'}
        </p>
        <p>
          Svaki slijed počinje od početnog stanja. Jedan ciklus Labosa traje 100 ms virtualnog vremena.
          Vrijednosti čitaj redom <b>{signals}</b>.
        </p>
        {traces.LAD.map((section, s) => (
          <div key={section.title} className="plc-pilot-sequence">
            <h3>{section.title}</h3>
            <div className="plc-trace" tabIndex={0} role="region" aria-label={section.title}>
              <table className="plc-table">
                <thead>
                  <tr>
                    <th scope="col">Radnja</th>
                    <th scope="col">Ciklus</th>
                    <th scope="col">Vrijeme (ms)</th>
                    <th scope="col">Očekivano</th>
                    <th scope="col">LAD</th>
                    <th scope="col">FBD</th>
                  </tr>
                </thead>
                <tbody>
                  {section.rows.map((r, i) => (
                    <tr key={r.cycle}>
                      <th scope="row">{r.action}</th>
                      <td>{r.cycle}</td>
                      <td>{r.ms}</td>
                      <td>{r.expected.join(' · ')}</td>
                      {[r, traces.FBD[s].rows[i]].map((v, n) => (
                        <td key={n}>
                          {v.values.join(' · ')}
                          {!v.matches && <strong> · odstupanje {v.fault}</strong>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
        <p>{protocol.observation}</p>
      </section>
    </main>
  );
}
