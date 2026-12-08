import { useState } from 'react';
import { download } from '../project/archive';
import type { Project } from '../project/model';
import { studentCriteria } from '../grading/studentLibrary';
import { libraryFile, libraryMain, libraryMode, portableStudentCpp } from './studentLibrary';
import { PracticeCapture, type PracticeRun, type SaveCapture } from './CaptureButtons';
import { StationEvidence } from './CollectionMaterials';
import type { PracticeKey } from './collectionSimulation';

export function StudentLibraryPanel({
  lesson,
  project,
  run,
  edit,
  save,
  trial,
  capture,
  catalog,
}: {
  lesson: PracticeKey;
  project: Project;
  run: () => void;
  edit: (file: string) => void;
  save: (files: Record<string, string>) => void;
  trial: PracticeRun;
  capture: SaveCapture;
  catalog: () => void;
}) {
  const [message, setMessage] = useState('');
  const mp = project.language === 'micropython',
    name = libraryFile(project),
    mode = libraryMode(project);
  return (
    <article className="lesson-content">
      <div className="lesson-title">
        <div>
          <span className="lesson-kicker">{lesson.edition} · ESP32-S3</span>
          <h2>
            {lesson.exercise} ·{' '}
            {lesson.exercise === 'V4.2' ? 'Izrada učeničke biblioteke' : 'Jedna biblioteka u dva programa'}
          </h2>
        </div>
        <button onClick={catalog}>Moja zbirka</button>
      </div>
      <p>
        Biblioteka sadrži pravila koja zovu oba programa. A otvara ventil pri 27 °C i zatvara ga pri 26 °C. B
        otvara u trećoj sekundi i zatvara u sedmoj. Promatraj LED i servo na istom sklopu.
      </p>
      <section>
        <h3>Učenička biblioteka</h3>
        <ol>
          <li tabIndex={-1} id="collection-step-S1">
            S1 provjerava očitanje i primjenjuje korekciju. Ispitaj 24,5 °C uz korekciju +1 °C te očitanje
            izvan raspona.
          </li>
          <li tabIndex={-1} id="collection-step-S2">
            S2 odabire dopušteni impuls. Ispitaj oba položaja i impuls izvan odobrenih granica.
          </li>
          <li tabIndex={-1} id="collection-step-S3">
            S3 prihvaća naredbu nakon inicijalizacije. Kod odbijene naredbe prati stanje izlaza.
          </li>
        </ol>
        <p>
          U datoteci dopuni mjesta TODO.{' '}
          {mp
            ? 'Za pokretanje provjere postavi DOVRSENO = True.'
            : 'Nakon dovršetka upiši BIBLIOTEKA_DOVRSENA = true i ponovno prevedi program.'}
        </p>
        <button onClick={() => edit(name)}>Uredi {name}</button>
        <details>
          <summary>Prijenos biblioteke između V4.2 i V4.3</summary>
          <p>Izvezi datoteku nakon V4.2 i učitaj je u V4.3 u istoj jezičnoj izvedbi.</p>
          <button onClick={() => download(name, project.files[name], 'text/plain;charset=utf-8')}>
            Preuzmi svoju biblioteku
          </button>
          <label>
            Učitaj svoju biblioteku{' '}
            <input
              type="file"
              accept={mp ? '.py' : '.cpp'}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                try {
                  if (f.size > 131072 || !f.name.toLowerCase().endsWith(mp ? '.py' : '.cpp'))
                    throw Error('Odaberi datoteku odgovarajućeg jezika do 128 KiB.');
                  const text = await f.text();
                  if (!text.trim()) throw Error('Datoteka je prazna.');
                  if (!window.confirm('Zamijeniti izvor biblioteke u ovoj vježbi?')) return;
                  save({ [name]: mp ? text : portableStudentCpp(text) });
                  setMessage('Biblioteka je učitana. Ponovi A i B.');
                } catch (error) {
                  setMessage((error as Error).message);
                }
              }}
            />
          </label>
          <p role="status">{message}</p>
        </details>
      </section>
      {(['A', 'B'] as const).map((variant, i) => (
        <section key={variant}>
          <h3 tabIndex={-1} id={'collection-step-' + (i + 1)}>
            Program {variant} · {i ? 'vremenski raspored' : 'temperaturni senzor'}
          </h3>
          <p>
            {i
              ? 'Pričekaj otvaranje i ponovno zatvaranje. Spremi pokus B.'
              : 'U živim ulazima zadaj 24, 29 pa 24 °C. Pričekaj po jedno očitanje i spremi pokus A.'}
          </p>
          <button
            disabled={mode === variant}
            onClick={() => save({ [project.entryFile]: libraryMain(mp, variant) })}
          >
            Odaberi program {variant}
          </button>{' '}
          <button onClick={() => edit('program_' + variant.toLowerCase() + (mp ? '.py' : '.h'))}>
            Pogledaj program {variant}
          </button>{' '}
          {mode === variant && (
            <>
              <button onClick={run}>Pokreni program {variant}</button>
              <PracticeCapture project={project} index={i} run={trial} save={capture} />
            </>
          )}
        </section>
      ))}
      <section>
        <h3 tabIndex={-1} id="collection-step-3">
          Rezultat i zaključak
        </h3>
        <ul>
          {studentCriteria.map((c) => (
            <li key={c.id}>
              {c.description} ({c.maxPoints} b.)
            </li>
          ))}
        </ul>
        <p>
          Za provjeru svakog dijela spremi barem jedan pokus s aktualnom bibliotekom. Za zadnja dva boda
          spremi oba pokusa nakon posljednje izmjene.
        </p>
        <label>
          Što se nakon jedne izmjene biblioteke promijenilo u oba programa?
          <textarea
            maxLength={3000}
            value={project.files['zakljucak.txt'] ?? ''}
            onChange={(e) => save({ 'zakljucak.txt': e.target.value })}
          />
        </label>
      </section>
      <StationEvidence track={lesson.track} guide="v14" id={lesson.exercise} edition={lesson.edition} />
    </article>
  );
}
