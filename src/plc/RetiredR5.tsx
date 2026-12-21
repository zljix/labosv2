import { appAsset } from '../platform/assets';
import { useOffline } from '../platform/offline';
import { GradingReport } from '../platform/SchoolGrading';
import { download } from '../project/archive';
import type { R5Project } from './adapters/versioned-project';
import type { R5SchoolPanelState } from './school';
import { plcUrl } from './project';
import { exerciseById, type ExerciseId } from './course';

// Only read keys created by the former preview. Do not copy them into R4 or
// touch either project's storage. Export the original JSON, without conversion.
export function retiredR5Copy(params: URLSearchParams) {
  if (params.get('r5Preview') !== '1' || params.has('schoolAssignment') ||
      params.has('plcTde') || params.has('pilot')) return;
  const exercise = exerciseById(params.get('plc'))?.id;
  if (!exercise || !/^(?:PLC0[1-5]|PLC10)$/.test(exercise)) return;
  const token = params.get('plcSnimka');
  let raw: string | null;
  try {
    raw = token
      ? sessionStorage.getItem('plc-r5-snimka/' + token)
      : localStorage.getItem('labos-plc-r5-preview:' + location.pathname.replace(/index\.html$/, '') + '/' + exercise);
  } catch { return; }
  if (raw === null && !token) return;
  return { exercise, raw };
}

function exportJson(exercise: string, label: string, raw: string) {
  download(exercise + '-R5-' + label + '.json', raw, 'application/json');
}

export function RetiredR5Local({ exercise, raw }: { exercise: ExerciseId; raw: string | null }) {
  useOffline();
  return <main className="plc-loading">
    <h1>Arhiva prethodnog rada</h1>
    <p>R5 više nije dio Labosa. Ovdje nema simulacije ni novih predaja.</p>
    {raw === null ? <p>Ova snimka nije dostupna na uređaju.</p> :
      <button onClick={() => exportJson(exercise, 'lokalno', raw)}>Preuzmi prethodni JSON</button>}
    <p><a href={plcUrl(exercise).href}>Otvori redovnu vježbu R4</a></p>
  </main>;
}

export function RetiredR5School({ project, local, pending, state }: {
  project: R5Project; local?: R5Project; pending?: R5Project; state?: R5SchoolPanelState;
}) {
  const saved = state?.baseline ?? project;
  const json = (p: R5Project) => JSON.stringify(p, null, 2);
  return <main className="plc-loading">
    <h1>Arhiva prethodnog rada</h1>
    <p>R5 više nije dio Labosa. Sačuvane zapise možeš preuzeti, bez pokretanja ili izmjena.</p>
    <p>{saved.exercise} · {saved.language}{state ? ' · r' + state.revision : ''}</p>
    {state && <button onClick={() => exportJson(saved.exercise, 'r' + state.revision, json(saved))}>Preuzmi spremljeni JSON</button>}
    {local && <button onClick={() => exportJson(local.exercise, 'lokalno', json(local))}>Preuzmi lokalnu kopiju</button>}
    {pending && <button onClick={() => exportJson(pending.exercise, 'nesinkronizirano', json(pending))}>Preuzmi nesinkroniziranu kopiju</button>}
    {state?.word && <p><a download href={appAsset('api/index.php?action=submission-word&id=' +
      state.attemptId + '&revision=' + state.revision)}>Preuzmi predani Word · {state.word}</a></p>}
    {state?.report && <GradingReport grading={state.report} />}
    <p><a href={appAsset('school.html#school-work')}>Moje dodjele</a></p>
  </main>;
}
