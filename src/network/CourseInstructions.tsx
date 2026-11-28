import type { Project } from '../project/model';
import { answerChoices } from '../grading/collections';
import { responseFile, trialFile } from '../grading/snapshot';
import { PracticeCapture, type PracticeRun, type SaveCapture } from '../lessons/CaptureButtons';
import { StationEvidence } from '../lessons/CollectionMaterials';
import { courseDetails, type CourseExercise } from './httpCourse';
import { SavedNetworkExcerpt } from './SavedNetworkExcerpt';
import { SeriesProgress } from './SeriesCapture';

interface Props {
  id: CourseExercise;
  project: Project;
  open: () => void;
  edit: () => void;
  catalog: () => void;
  mqtt: boolean;
  run: () => void;
  switchMode: (m: 'http' | 'mqtt') => void;
  trial: PracticeRun;
  capture: SaveCapture;
  save: (files: Record<string, string>) => void;
}
export function CourseInstructions({
  id,
  project,
  open,
  edit,
  catalog,
  mqtt,
  run,
  switchMode,
  trial,
  capture,
  save,
}: Props) {
  const timing = id === 'V2.2',
    cpp = project.language === 'arduino-cpp',
    details = courseDetails[id];
  const openNetwork = () => (mqtt ? switchMode('http') : open());
  return (
    <article className="lesson-content">
      <div className="lesson-title">
        <div>
          <span className="lesson-kicker">IoT · ESP32-S3 · {cpp ? 'Arduino/C++' : 'MicroPython'}</span>
          <h2>
            {id} · {details.title}
          </h2>
        </div>
        <button onClick={catalog}>Moja zbirka</button>
      </div>
      <section>
        <h3 id="collection-step-1" tabIndex={-1}>
          {timing ? '1 · Izmjeri početnih 2000 ms' : '1 · HTTP pokus'}
        </h3>
        <p>
          Odaberi „{mqtt ? 'Vrati HTTP program' : 'Otvori Mrežu'}”, pokreni pločicu i u ugrađenom pregledniku otvori ponuđenu adresu za u07.
          Gumb „{timing ? 'Pomakni sat' : 'Sljedeća razmjena'}” pomiče simulirani sat. „Osvježi” ponavlja
          čitanje stranice.
        </p>
        {timing ? (
          <>
            <p>
              Označi tri uzastopna valjana uzorka. Iz njihovih vremena na pločici izračunaj drugi minus
              prvi i treći minus drugi. Primjerice, 2779 − 778 = 2001 ms. I uz postavljeni interval
              od 2000 ms upiši razmak koji si izmjerio.
            </p>
            <h4 id="collection-step-osvjezavanje" tabIndex={-1}>Osvježavanje između mjerenja</h4>
            <p>Nakon očitanja jednog uzorka dvaput odaberi „Osvježi” prije sljedećeg pomaka sata.
              Usporedi broj i vrijeme uzorka. Taj dokaz možeš spremiti u bilo kojoj od tri serije.</p>
            <p>Upiši oba izračunana razmaka, odaberi „Zabilježi izračun” i spremi seriju „Početnih 2000 ms”.</p>
            <SavedNetworkExcerpt project={project} index={0} file="mrezna-serija-0.txt" label="Spremljeni zapis početnih 2000 ms" />
          </>
        ) : (
          <>
            <p>
              Označi isti novi uzorak u oba prikaza, zatim pošalji OPEN.{' '}
              {cpp && 'Upravljački ključ nalazi se na kartici uređaja. '}Pomakni dvije razmjene da vidiš
              preuzimanje i potvrdu pločice (ACK). Prati isti broj naredbe.
            </p>
            <p>
              U „Prometu” otvori{' '}
              {cpp
                ? 'POST /api/state koji u zahtjevu sadrži ack.cmd_id za taj OPEN i accepted = true. U odgovoru vidi vrstu heartbeat.'
                : 'POST /api/update čiji odgovor sadrži command = OPEN i cmd_id. U kasnijem zahtjevu pronađi ack_id s istim brojem.'}{' '}
              Odaberi „Označi ovu razmjenu”.
            </p>
            <p>Vrati AUTO i pričekaj njegov ACK. Upiši oznaku u99, pomakni sat i pronađi novi lokalni
              uzorak u07. Vrati oznaku u07 u pregledniku i spremi HTTP pokus.</p>
          </>
        )}
        <button className="primary" onClick={openNetwork}>
          {mqtt ? 'Vrati HTTP program' : 'Otvori Mrežu'}
        </button>
      </section>
      <section>
        <h3 id="collection-step-2" tabIndex={-1}>
          {timing
            ? '2 · Izmjeri seriju od 3000 ms'
            : '2 · Lokalni MQTT model'}
        </h3>
        {timing ? (
          <>
            <p>
              U {project.entryFile} promijeni INTERVAL_MS s 2000 na 3000. U Mreži odaberi „Pokreni novu
              seriju”. Označi tri uzastopna uzorka iz tog pokretanja, upiši oba razmaka i odaberi „Zabilježi
              izračun”. U polju „Serija za spremanje” odaberi „Izmjena na 3000 ms” i spremi seriju.
            </p>
            <button onClick={edit}>Uredi {project.entryFile}</button>
            <SavedNetworkExcerpt project={project} index={1} file="mrezna-serija-1.txt" label="Spremljeni zapis serije od 3000 ms" />
            <h4 id="collection-step-povratak" tabIndex={-1}>Povratak na 2000 ms</h4>
            <p>Vrati INTERVAL_MS na 2000 i odaberi „Pokreni novu seriju”. Označi tri nova uzorka,
              izračunaj oba razmaka i zabilježi izračun. Za spremanje odaberi „Povratak na 2000 ms”.</p>
            <button onClick={edit}>Uredi program za povratak na 2000 ms</button>
            <SavedNetworkExcerpt project={project} index={2} file="mrezna-serija-2.txt" label="Spremljeni zapis povratka na 2000 ms" />
            <h4 id="collection-step-temperatura" tabIndex={-1}>Temperaturni pragovi i LED21</h4>
            <p>
              Prije spremanja serije zadaj 26,5 → 27 → 26,5 → 26 °C u istom pokretanju. Na svakoj temperaturi
              pričekaj novo mjerenje, očitaj cilj i pogledaj LED21. Dokaz možeš prikupiti u bilo kojoj seriji.
              Zašto se na 26,5 °C mogu pojaviti dva različita cilja?
            </p>
            <SeriesProgress project={project} exercise="V2.2"/>
          </>
        ) : (
          <>
            <p>
              Drugi program je postojeći lokalni model MQTT-a. Program čita pripremljene poruke. Pokreni ga, u
              Izlazu pronađi PUBLISH, naziv teme i potvrdu OPEN pa zabilježi pokus. Na školskoj postaji isti
              postupak izvedi s brokerom i nadzornom stranicom na portu 8081.
            </p>
            {mqtt ? (
              <>
                <div className="lesson-inline-actions">
                  <button onClick={run}>Pokreni MQTT model</button>
                  <button onClick={edit}>Uredi {project.entryFile}</button>
                </div>
                <PracticeCapture project={project} index={1} run={trial} save={capture} />
              </>
            ) : (
              <button onClick={() => switchMode('mqtt')}>Otvori lokalni MQTT program</button>
            )}
            <p>
              HTTP pokus · {project.files[trialFile(0)] ? 'spremljeno' : 'čeka pokus'} · MQTT pokus ·{' '}
              {project.files[trialFile(1)] ? 'spremljeno' : 'čeka pokus'}
            </p>
          </>
        )}
      </section>
      <section>
        <h3 id="collection-step-3" tabIndex={-1}>
          3 · Objasni rezultat
        </h3>
        {!timing && <div className="network-excerpts">
          <SavedNetworkExcerpt project={project} index={0} file="mrezni-pokus.txt" label="Spremljeni HTTP zapis" />
          <SavedNetworkExcerpt project={project} index={1} file="izmijenjeni-pokus.txt" label="Spremljeni ispis lokalnog MQTT modela" />
        </div>}
        <label>
          {details.question} · 2 boda
          <select
            value={project.files[responseFile] ?? ''}
            onChange={(e) => save({ [responseFile]: e.target.value })}
          >
            <option value="">Odaberi odgovor</option>
            {answerChoices(id, project).map((c) => (
              <option key={c.value} value={c.value}>
                {c.text}
              </option>
            ))}
          </select>
        </label>
        <label>
          {timing
            ? 'Objasni razliku između osvježavanja stranice i novog mjerenja.'
            : 'Opiši kako si povezao HTTP naredbu s potvrdom, a MQTT poruku s temom.'}{' '}
          Zaključak čita nastavnik.
          <textarea
            maxLength={3000}
            value={project.files['zakljucak.txt'] ?? ''}
            onChange={(e) => save({ 'zakljucak.txt': e.target.value })}
          />
        </label>
      </section>
      <StationEvidence guide="v15" id={id} edition={cpp ? 'Arduino' : 'MicroPython'} />
    </article>
  );
}
