import {hasNetworkEvidence,evidenceInstructions} from './collectionEvidence';
import type { Project } from '../project/model';
import { answerChoices } from '../grading/collections';
import { responseFile, trialFile } from '../grading/snapshot';
import { StationEvidence } from '../lessons/CollectionMaterials';
import { mqttDetails } from './mqttCourse';
import { mqttExercise, isMqttProject, monitorAddress } from './mqttLab';
import { address } from './httpLab';
import { mqttSections } from './unit2Sections';
import { SavedNetworkExcerpt } from './SavedNetworkExcerpt';
interface Props {
  project: Project;
  open: () => void;
  catalog: () => void;
  edit: () => void;
  switchMode: (m: 'http' | 'mqtt') => void;
  save: (f: Record<string, string>) => void;
}
export function MqttInstructions({ project, open, catalog, edit, switchMode, save }: Props) {
  const id = mqttExercise(project)!,
    d = mqttDetails[id],
    comparison = id === 'V2.3',
    mqtt = isMqttProject(project);
  const edition = project.language === 'micropython' ? 'MicroPython' : 'Arduino';
  const [first, second] = mqttSections[id];
  const brokerIntro = <p>Broker na portu 1883 prosljeđuje objavu pretplatniku odgovarajuće teme.
    Nadzorna stranica na <code>{monitorAddress}</code> prikazuje primljeno mjerenje pločice u07.</p>;
  return (
    <article className="lesson-content">
      <div className="lesson-title">
        <div>
          <span className="lesson-kicker">
            {JSON.parse(project.files['zbirka.json']).track === 'us'
              ? 'Ugradbeni sustavi'
              : 'Internet stvari'}{' '}
            · ESP32-S3 · {edition}
          </span>
          <h2>
            {id} · {d.title}
          </h2>
        </div>
        <button onClick={catalog}>Moja zbirka</button>
      </div>
      <section>
        <h3 id="collection-step-1" tabIndex={-1}>
          1 · {comparison ? 'HTTP pokus' : first.title}
        </h3>
        {comparison
          ? <p>Odaberi „{mqtt ? 'Otvori HTTP program' : 'Otvori Mrežu'}”, pokreni pločicu pa u virtualnom pregledniku otvori <code>{address}</code>.
              Poslužitelj odgovara na zahtjeve preglednika i pločice. ACK je potvrda pločice s brojem
              obrađene naredbe.</p>
          : <><p>U prikazu Mreža pokreni pločicu i usporedi oznaku u07, pokretanje i broj uzorka na oba prikaza.</p>{brokerIntro}</>}
        <p>{d.steps[0]}</p>
        {comparison && (
          <p>
            {edition === 'MicroPython'
              ? 'U Prometu označi POST /api/update čiji odgovor sadrži OPEN i cmd_id.'
              : 'U Prometu označi POST /api/state čiji zahtjev sadrži prihvaćeni ack.cmd_id za OPEN. Ogledni ključ pronađi na kartici uređaja.'}
          </p>
        )}
        <button className="primary" onClick={comparison && mqtt ? () => switchMode('http') : open}>
          {comparison && mqtt ? 'Otvori HTTP program' : 'Otvori Mrežu'}
        </button>
      </section>
      <section>
        <h3 id="collection-step-2" tabIndex={-1}>
          2 · {comparison ? 'MQTT pokus' : second.title}
        </h3>
        {comparison && brokerIntro}
        <p>{d.steps[1]}</p>
        <p>
          {id === 'V2.5'
            ? 'LED21 pokazuje cilj otvora, a LED47 stanje alarma. Histereza znači da uključivanje i isključivanje imaju različite pragove.'
            : 'ACK je odgovor pločice s brojem naredbe i ishodom obrade. Poruka nadzora (heartbeat) potvrđuje da aplikacija još prati uređaj. Tijekom pauze broker i mjerenje nastavljaju raditi.'}
        </p>
        <div className="lesson-inline-actions">
          <button onClick={comparison && !mqtt ? () => switchMode('mqtt') : open}>
            {comparison && !mqtt ? 'Otvori MQTT program' : 'Otvori MQTT nadzor'}
          </button>
          <button onClick={edit}>Uredi {project.entryFile}</button>
        </div>
        <p>
          {comparison ? 'HTTP · ' + (project.files[trialFile(0)] ? 'spremljeno' : 'čeka pokus') + ' · ' : ''}
          MQTT · {project.files[trialFile(comparison ? 1 : 0)] ? 'spremljeno' : 'čeka pokus'}
        </p>
      </section>
      <section>
        <h3 id="collection-step-3" tabIndex={-1}>
          3 · Objasni rezultat
        </h3>
        {comparison && <div className="network-excerpts">
          <SavedNetworkExcerpt project={project} index={0} file="http-isjecak.txt" label="Spremljeni HTTP zapis" />
          <SavedNetworkExcerpt project={project} index={1} file="mqtt-isjecak.txt" label="Spremljeni MQTT zapis" />
        </div>}
        <fieldset>
          <legend>{d.question} · 2 boda</legend>
          {answerChoices(id, project).map((c) => (
            <label className="practice-option" key={c.value}>
              <input
                type="radio"
                name="odgovor-mqtt"
                checked={project.files[responseFile] === c.value}
                onChange={() => save({ [responseFile]: c.value })}
              />
              {c.text}
            </label>
          ))}
        </fieldset>
        <details>
          <summary>Uvjeti za 8 bodova iz pokusa</summary>
          <ol>
            {d.criteria.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ol>
        </details>
      </section>
      {hasNetworkEvidence(id)&&<p>{evidenceInstructions(id)}</p>}
      <StationEvidence track={JSON.parse(project.files['zbirka.json']).track} id={id} edition={edition} guide="v16" />
    </article>
  );
}
