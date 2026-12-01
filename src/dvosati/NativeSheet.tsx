import { FirstLessonPanel, type FirstControls } from './FirstLessonPanel';
import { firstReportLines } from './firstLesson';
import { Submission } from '../putanje/Submission';
import { Guide } from './LessonGuide';
import { lessons } from './guide';
import { nativeId, parent, pollTrace, prompt, readSheet, samples } from './native';
import { download } from '../project/archive';
import type { Project } from '../project/model';
import { wordLines } from '../grade4/report';
import { trialFile } from '../grading/snapshot';
import { libraryFile } from '../lessons/studentLibrary';
export function NativeSheet({
  project: p,
  save,
  archive, first,
}: {
  project: Project;
  first?: FirstControls;
  archive?: {
    scope: string;
    collect: (doc: Uint8Array) => Promise<{ expected: string[]; files: Record<string, Uint8Array> }>;
  };
  save: (files: Record<string, string>) => void;
}) {
  const id = nativeId(p);
  if (!id) return null;
  const s = readSheet(p),
    l = lessons[id],
    update = (patch: Partial<typeof s>) => save({ 'dvosat-rad.json': JSON.stringify({ ...s, ...patch }) });
  const labels = {
    prediction: 'Moje predviđanje',
    observations: 'Ulazi, ID-evi, očekivani i izmjereni izlazi',
    conclusion: 'Zaključak potkrijepljen mjerenjem',
  };
  const timeline =
    id === 'IO1-11'
      ? [
          'Referenca ' + s.reference + ' °C',
          ...[s.sensorA, s.sensorB].map(
            (n, i) =>
              'Senzor ' +
              (i ? 'B' : 'A') +
              ' · ' +
              n +
              ' °C · odstupanje ' +
              (n - s.reference).toFixed(2) +
              ' °C',
          ),
        ]
      : id === 'IO1-13'
        ? [2, 3].map((n) => n + ' s · detektirana vremena (s): ' + (samples(s, n).join(', ') || 'nema'))
        : id === 'IO1-14'
          ? pollTrace(s.poll).map((r) => r.t + ' s · HTTP ' + r.id)
          : [];
  const beforeA = 'dvosat-prije-a.json',
    beforeB = 'dvosat-prije-b.json';
  const makeWord = () =>
    wordLines([
      id + ' · ' + l.title,
      l.task,
      l.proof,
      ...Object.entries(labels).flatMap(([k, v]) => [v, s[k as keyof typeof labels] || '—']),
      ...timeline,
      ...(id === 'C1-01' ? firstReportLines(p) : []),
      prompt[id],
      s.answer,
      ...['dvosat-granica.txt', 'dvosat-test.txt', libraryFile(p), p.entryFile]
        .filter((n) => id !== 'C1-01' && p.files[n])
        .flatMap((n) => [n, ...p.files[n].split('\n')]),
    ]);
  return (
    <section className="lesson-content">
      <h2>
        {id} · {l.title}
      </h2>
      <Guide id={id} />
      {id === 'C1-01' && first ? <FirstLessonPanel project={p} controls={first} save={save}/> : <p>Za izvedbu koristi kontrole postaje {parent[id]} ispod radnog lista. Spremi pokus na toj postaji.</p>}
      {id === 'IO1-11' && (
        <fieldset>
          <legend>Referentni par senzora</legend>
          {(['reference', 'sensorA', 'sensorB'] as const).map((k, i) => (
            <label key={k}>
              {['Referenca', 'Senzor A', 'Senzor B'][i]} (°C)
              <input
                key={p.id + k}
                type="number"
                step="0.05"
                min="-55"
                max="125"
                defaultValue={s[k]}
                onBlur={(e) => {
                  const n = e.target.valueAsNumber;
                  if (Number.isFinite(n) && n >= -55 && n <= 125) update({ [k]: n });
                  else e.target.value = String(s[k]);
                }}
              />
            </label>
          ))}
        </fieldset>
      )}
      {id.startsWith('C4') && (
        <details>
          <summary>Prenesi svoju biblioteku između dvosata</summary>
          <p>
            Preuzmi izvornu datoteku nakon rada. U školskom pokušaju sljedećeg dvosata možeš njome zamijeniti
            početnu biblioteku. Učitavaj datoteku istog jezika i imena.
          </p>
          <button onClick={() => download(libraryFile(p), p.files[libraryFile(p)], 'text/plain')}>
            Preuzmi moju biblioteku
          </button>
          <label>
            Učitaj moju biblioteku
            <input
              type="file"
              accept={p.language === 'micropython' ? '.py' : '.cpp'}
              onChange={async (e) => {
                const input = e.target,
                  file = input.files?.[0];
                if (!file) return;
                if (file.name !== libraryFile(p) || file.size > 131072 || !file.size) {
                  input.setCustomValidity('Odaberi ' + libraryFile(p) + ' do 128 KiB.');
                  input.reportValidity();
                  return;
                }
                input.setCustomValidity('');
                const source = await file.text();
                save({ [libraryFile(p)]: source });
                input.value = '';
              }}
            />
          </label>
        </details>
      )}
      {id === 'C4-03' && p.language === 'micropython' && (
        <p>
          Nakon što dopuniš S1 i S2 postavi DOVRSENO = True da bi ispitni program mogao uvesti tvoju
          biblioteku.
        </p>
      )}
      {id === 'C4-03' && p.language !== 'micropython' && (
        <p>
          Nakon dopune funkcija S1 i S2 postavi BIBLIOTEKA_DOVRSENA na true u izvornoj datoteci i prevedi
          ispitni program.
        </p>
      )}
      {id === 'IO1-13' && (
        <fieldset>
          <legend>Kratka pobuda · uzorkovanje od t = 0 s</legend>
          {(['start', 'duration'] as const).map((k, i) => (
            <label key={k}>
              {['Početak pobude (s)', 'Trajanje (s)'][i]}
              <select value={s[k]} onChange={(e) => update({ [k]: +e.target.value })}>
                {Array.from({ length: 10 }, (_, i) => (
                  <option key={i}>{i + 1}</option>
                ))}
              </select>
            </label>
          ))}
          <p>Na početku je pobuda aktivna, a na kraju se gasi.</p>
        </fieldset>
      )}
      {id === 'IO1-14' && (
        <label>
          Interval HTTP dohvata (s). MQTT zaprima M1 u 1 s, M2 u 2 s, M3 u 4 s.
          <select value={s.poll} onChange={(e) => update({ poll: +e.target.value })}>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      )}
      {timeline.length > 0 && (
        <details>
          <summary>Prikaži vremensku crtu i provjeri predviđanje</summary>
          <ul>
            {timeline.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </details>
      )}
      {id === 'C4-04' && (
        <p>
          U glavnom programu pozovi funkciju korekcije s jednom unutarnjom vrijednošću, granicama −55 i 125 te
          vrijednošću izvan raspona (pomak 0). Neka ispiše točno jedan redak PROVJERA OK ako svi rezultati
          odgovaraju očekivanju ili PROVJERA GRESKA ako se razlikuju. Odaberi „Spremi ispitni program”, zatim
          vrati program A i zabilježi pokus.
        </p>
      )}
      {id === 'C4-04' && (
        <button onClick={() => save({ 'dvosat-test.txt': p.files[p.entryFile] })}>
          {p.files['dvosat-test.txt'] ? 'Zamijeni' : 'Spremi'} ispitni program
        </button>
      )}
      {id === 'C4-07' && (
        <>
          <button
            disabled={!p.files[trialFile(0)] || !p.files[trialFile(1)]}
            onClick={() => save({ [beforeA]: p.files[trialFile(0)], [beforeB]: p.files[trialFile(1)] })}
          >
            {p.files[beforeA]
              ? 'Zamijeni početnu inačicu obaju pokusa'
              : 'Zabilježi početnu inačicu obaju pokusa'}
          </button>
          <p>{p.files[beforeA] ? 'Početni par je spremljen.' : 'Najprije zabilježi A i B.'}</p>
        </>
      )}
      {Object.entries(labels).map(([k, label]) => (
        <label key={k}>
          {label}
          <textarea
            maxLength={2000}
            value={s[k as keyof typeof labels]}
            onChange={(e) => update({ [k]: e.target.value })}
          />
        </label>
      ))}
      {id === 'C4-03' && (
        <label>
          Najveće dopušteno sirovo očitanje uz pomak +2 °C i gornju granicu 125 °C
          <input
            maxLength={20}
            value={p.files['dvosat-granica.txt'] ?? ''}
            onChange={(e) => save({ 'dvosat-granica.txt': e.target.value })}
          />
        </label>
      )}
      <label>
        {prompt[id]}
        <input maxLength={100} value={s.answer} onChange={(e) => update({ answer: e.target.value })} />
      </label>
      <button
        onClick={() =>
          download(
            id + '-zapisnik.docx',
            makeWord(),
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          )
        }
      >
        Preuzmi Word zapisnik dvosata
      </button>
      {archive && (
        <Submission
          scope={archive.scope}
          id={id}
          title={l.title}
          collect={() => archive.collect(makeWord())}
        />
      )}
    </section>
  );
}
