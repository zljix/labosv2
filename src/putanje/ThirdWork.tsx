import { cleanCollectionSources } from '../platform/collectionPrivacy';
import { strToU8 } from 'fflate';
import { readPractice, type PracticeKey } from '../lessons/collectionSimulation';
import type { Project } from '../project/model';
import { exportZip } from '../project/archive';
import { wordLines } from '../grade4/report';
import { parts, thirdLesson, kindName, type ThirdLesson, type ThirdTrack } from './plan';
import { Submission } from './Submission';
export const thirdScope = (track: ThirdTrack, id: string, edition: string) => [track, id, edition].join('/');
export const partName = (k: PracticeKey) => k.track + '-' + k.exercise + '.zip';
const fields = [
  ['predvidjanje', 'Predviđanje i uvjeti pokusa'],
  ['mjerenja', 'Izmjereni ulazi, izlazi i jedinice'],
  ['zakljucak', 'Usporedba, zaključak i dokaz'],
] as const;
export function ThirdWork({
  p,
  k,
  open,
  save,
  projects,
  busy,
}: {
  p: Project;
  k: PracticeKey;
  open: (key: PracticeKey) => void;
  save: (file: string, text: string) => void;
  projects: () => Promise<Project[]>;
  busy: boolean;
}) {
  const track = k.yearTrack ?? k.track,
    l = thirdLesson(track, k.yearId);
  if (!l) return null;
  const refs = parts(track, l),
    idx = refs.findIndex((r) => r.track === k.track && r.exercise === k.exercise);
  const filename = (key: string) => 'dvosat-' + key + '.txt';
  async function collect(lesson: ThirdLesson) {
    const all = await projects(),
      files: Record<string, Uint8Array> = {},
      lines = [lesson.id + ' · ' + lesson.title, lesson.task, lesson.proof];
    for (const r of refs) {
      const part = all.find((doc) => {
        const s = readPractice(doc);
        return (
          s?.yearId === lesson.id &&
          s.yearTrack === track &&
          s.track === r.track &&
          s.exercise === r.exercise &&
          s.edition === k.edition
        );
      });
      if (!part) throw Error('Otvori i izvedi dio ' + r.exercise + ' prije predaje.');
      const submitted = structuredClone(part);
      cleanCollectionSources(submitted);
      files[partName({ ...r, edition: k.edition })] = exportZip(submitted);
      lines.push(
        r.exercise + ' · ' + k.edition,
        ...fields.flatMap(([key, label]) => [label, submitted.files[filename(key)] || '—']),
        part.entryFile,
        ...submitted.files[part.entryFile].split('\n'),
      );
    }
    files['Zapisnik.docx'] = wordLines(lines);
    files['Zadatak.txt'] = strToU8(lesson.task + '\n' + lesson.proof);
    return { files, expected: refs.map((r) => partName({ ...r, edition: k.edition })) };
  }
  return (
    <article className="lesson-content">
      <h2>
        {l.id} · {l.title}
      </h2>
      <p>
        {l[track]}. dvosat · 90 min · {k.edition}
      </p>
      <p>
        <strong>Zadatak</strong> {l.task}
      </p>
      <p>
        Prvih 45 min · {l.first} · {kindName(l.firstKind)}. Drugih 45 min · {l.second} ·{' '}
        {kindName(l.secondKind)}.
      </p>
      {refs.length > 1 && (
        <div>
          <p>Svaki dio ima svoj program i sklop. Između dijelova možeš se vraćati tijekom rada.</p>
          {refs.map((r, i) => (
            <button
              key={r.track + r.exercise}
              disabled={busy || i === idx}
              onClick={() => open({ ...k, ...r })}
            >
              {i + 1}. dio · {r.exercise}
            </button>
          ))}
        </div>
      )}
      <p>
        <strong>Dokaz koji pripremaš</strong> {l.proof}
      </p>
      {fields.map(([id, label]) => (
        <label key={id}>
          {label}
          <textarea
            maxLength={4000}
            value={p.files[filename(id)] ?? ''}
            onChange={(e) => save(filename(id), e.target.value)}
          />
        </label>
      ))}
      <Submission
        scope={thirdScope(track, l.id, k.edition)}
        id={l.id}
        title={l.title}
        collect={() => collect(l)}
        disabled={busy}
      />
    </article>
  );
}
