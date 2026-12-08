import {hasNetworkEvidence,evidenceInstructions} from './collectionEvidence';
import type { Project } from '../project/model';
import { answerChoices } from '../grading/collections';
import { responseFile, trialFile } from '../grading/snapshot';
import { StationEvidence } from '../lessons/CollectionMaterials';
import { stationDetails, thresholdSteps } from './stationCourse';
import { stationExercise } from './stationLab';
import { SeriesProgress } from './SeriesCapture';
export function StationInstructions({
  project,
  open,
  edit,
  catalog,
  save,
}: {
  project: Project;
  open: () => void;
  edit: () => void;
  catalog: () => void;
  save: (f: Record<string, string>) => void;
}) {
  const id = stationExercise(project)!,
    d = stationDetails[id],
    mp = project.language === 'micropython';
  return (
    <article className="lesson-content">
      <div className="lesson-title">
        <div>
          <span className="lesson-kicker">
            {JSON.parse(project.files['zbirka.json']).track === 'iot'
              ? 'Internet stvari'
              : 'Ugradbeni sustavi'}{' '}
            · {mp ? 'MicroPython' : 'Arduino/C++'}
          </span>
          <h2>
            {id} · {d.title}
          </h2>
        </div>
        <button onClick={catalog}>Moja zbirka</button>
      </div>
      <section>
        <h3 id="collection-step-1" tabIndex={-1}>
          {id === 'V4.6' ? '1 · Ispitaj početnu inačicu A' : '1 · Pripremi program i poveži postaju'}
        </h3>
        <p>
          {mp
            ? 'Pločica je TCP klijent. Na portu 8765 šalje mjerenje kao redak JSON-a i čita jedan odgovor. Potvrdu naredbe (ACK) s istim cmd_id šalje u idućem mjerenju.'
            : 'Broker na portu 1883 prenosi MQTT objave prema temi. Pločica prima naredbu na iot/u07/command i vraća njezinu potvrdu (ACK) na iot/u07/state. Svježa potvrda živosti (lease_ack) održava ručni način.'}{' '}
          Nadzorna stranica na portu 8084 prikazuje posljednje primljeno mjerenje.
        </p>
        <p>
          LED21 pokazuje cilj otvora. LED47 pokazuje alarm. Histereza znači da između pragova vrijedi
          prethodno stanje. DS18B20 u simulatoru mora biti ispravno spojen. Izvor SIM reproducira zadani niz
          neovisno o senzoru.
        </p>
        <p>{d.steps[0]}</p>
        <div className="lesson-inline-actions">
          <button onClick={edit}>Uredi ucenik.{mp ? 'py' : 'h'}</button>
          <button className="primary" onClick={open}>
            Otvori Mrežu
          </button>
        </div>
      </section>
      <section>
        <h3 id="collection-step-2" tabIndex={-1}>
          2 · Ispitaj i spremi dokaz
        </h3>
        {id === 'V4.6' ? (
          <>
            <h4 id="collection-step-B" tabIndex={-1}>Inačica B · prag otvaranja 28 °C</h4>
            <p>{thresholdSteps.B}</p>
            <h4 id="collection-step-C" tabIndex={-1}>Inačica C · povratak na 27 °C</h4>
            <p>{thresholdSteps.C}</p>
            <p>Nakon izmjene programa odaberi „Pokreni novu inačicu” u Mreži. Svako pokretanje ima svoj
              identifikator. A i C imaju isti prag, a zasebne snimke pokazuju kako se cilj ponaša prije i nakon vraćanja praga.</p>
          </>
        ) : <p>{d.steps[1]}</p>}
        <p>
          Prvi pomak sata traje 1,8 s, a svaki sljedeći 2 s. U kartici „Spremljeni dokaz” spremi radnje i
          program. Za Word kopiraj isječak pa svojim riječima objasni opažanje.
        </p>
        {id === 'V4.6' ? <SeriesProgress project={project} exercise={id}/>
          : <p>Pokus · {project.files[trialFile(0)] ? 'spremljeno' : 'čeka spremanje'}</p>}
      </section>
      <section>
        <h3 id="collection-step-3" tabIndex={-1}>
          3 · Objasni rezultat
        </h3>
        <fieldset>
          <legend>{d.question} · 2 boda</legend>
          {answerChoices(id, project).map((c) => (
            <label className="practice-option" key={c.value}>
              <input
                type="radio"
                name="odgovor-postaja"
                checked={project.files[responseFile] === c.value}
                onChange={() => save({ [responseFile]: c.value })}
              />
              {c.text}
            </label>
          ))}
        </fieldset>
      </section>
      <details>
        <summary>Uvjeti za bodovanje</summary>
        <ol>
          {d.criteria.map((s) => (
            <li key={s}>{s} · 1 bod</li>
          ))}
        </ol>
      </details>
      {hasNetworkEvidence(id)&&<p>{evidenceInstructions(id)}</p>}
      <StationEvidence track={JSON.parse(project.files['zbirka.json']).track} id={id} edition={mp ? 'MicroPython' : 'Arduino'} guide="v17" />
    </article>
  );
}
