import { SchoolApi } from '../platform/schoolSync';
import { useEffect, useState } from 'react';
import { jsonDraft, importDraft, previousDraftScopes, readDraft, transferProject, type Draft } from './drafts';

export default function ContinueProject({
  draft,
  previous,
  userId,
  attemptId,
  busy,
  replace,
  run,
}: {
  draft: Draft;
  previous: string;
  userId?: number;
  attemptId?: number;
  busy: boolean;
  replace: (draft: Draft) => Promise<void>;
  run: (task: () => Promise<void>) => void;
}) {
  const [choices, setChoices] = useState<string[]>([]),
    [scope, setScope] = useState('');
  useEffect(() => {
    let live = true;
    setChoices([]); setScope('');
    void previousDraftScopes(previous, userId)
      .then((found) => {
        if (live) {
          setChoices(found);
          setScope(found[0] ?? '');
        }
      })
      .catch(() => {
        if (live) setChoices([]);
      });
    return () => {
      live = false;
    };
  }, [previous, userId]);
  async function apply(source: Draft) {
    const next=transferProject(draft,source);
    if(attemptId && next.unit==='I6.1') {
      if(!source.bytes?.length)throw Error('Za ovaj dvosat odaberi projekt sa spremljenim mjerenjima ili učitaj početni primjer.');
      next.importedStart=JSON.parse(jsonDraft(source)).bytes;
    }
    await replace(next);
  }
  return (
    <details className="g4-panel">
      <summary>Nastavi projekt iz {previous}</summary>
      <p>
        Preuzmi model, program API-ja, pokus ORM-a i bazu. U ovoj vježbi zasebno bilježiš mjerenja za
        bodovanje i pišeš zaključak.
      </p>
      <fieldset disabled={busy}>
        <legend>Izvor projekta</legend>
        {attemptId && userId && <button onClick={()=>run(async()=>{
          const api=new SchoolApi();
          await api.session(userId);
          const snapshot=await api.request('previous-project&id='+attemptId);
          const source=importDraft(JSON.stringify(snapshot.work),'iot2',previous);
          if(draft.unit==='I6.1' && !source.bytes?.length)throw Error('Predaja I5.3 nema spremljenu bazu. Učitaj početni primjer ili odaberi drugi spremljeni projekt.');
          await replace({...transferProject(draft,source),previousSubmission:snapshot.submissionId,importedStart:undefined});
        })}>Preuzmi moju školsku predaju iz {previous}</button>}
        {choices.length > 1 && (
          <label>
            Prethodni pokušaj
            <select value={scope} onChange={(e) => setScope(e.target.value)}>
              {choices.map((key) => (
                <option key={key} value={key}>
                  Pokušaj {key.split('/').at(-1)}
                </option>
              ))}
            </select>
          </label>
        )}
        {choices.length > 0 && (
          <button
            onClick={() =>
              run(async () => {
                const row = await readDraft('iot2', previous, scope);
                if (!row.revision) throw Error('Spremljeni pokus više nije dostupan na uređaju.');
                await apply(row.draft);
              })
            }
          >
            Preuzmi projekt iz {previous}
          </button>
        )}
        <label>
          Učitaj JSON iz vježbe {previous} s ovog ili drugog uređaja
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file)
                run(async () => {
                  if (file.size > 8000000) throw Error('Datoteka je prevelika za učenički pokus.');
                  await apply(importDraft(await file.text(), 'iot2', previous));
                });
            }}
          />
        </label>
      </fieldset>
    </details>
  );
}
