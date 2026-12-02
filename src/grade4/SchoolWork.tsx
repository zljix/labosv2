import SchoolGrading from '../platform/SchoolGrading';
import { useEffect, useMemo, useState } from 'react';
import { appAsset } from '../platform/assets';
import { encodeWord } from '../platform/CollectionSubmission';
import { documentOf, school, schoolDraft, parseDocument, type SchoolState } from './school';
import { type PathId, type Unit } from './catalog';
import { type Draft } from './drafts';

export interface SchoolContext {
  initial: Draft;
  scope: string;
  state?: SchoolState;
  label: string;
  rubricVersion?: string;
}
export function SchoolOpening({
  path,
  unit,
  assignment,
  copy,
  open,
}: {
  path: PathId;
  unit: Unit;
  assignment: string | null;
  copy: string | null;
  open: (s: SchoolContext) => React.ReactNode;
}) {
  const [context, setContext] = useState<SchoolContext>(),
    [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    async function read(): Promise<SchoolContext> {
      if (copy) {
        const doc = parseDocument(JSON.parse(sessionStorage.getItem('putanje4-pregled/' + copy) ?? 'null'));
        return {
          initial: schoolDraft(doc),
          scope: 'pregled/snimka/' + copy,
          label: 'Zasebna kopija odabrane školske revizije',
        };
      }
      const id = Number(assignment);
      if (!Number.isSafeInteger(id) || id < 1) throw Error('Nevaljana školska dodjela.');
      const { state, staff, staffKey, rubricVersion } = await school.open(id);
      return {
        initial: schoolDraft(state?.baseline ?? staff!),
        scope: state?.key ?? staffKey!,
        state,
        rubricVersion,
        label: state ? 'Školska dodjela' : 'Nastavnički pregled početne kopije',
      };
    }
    void read()
      .then((ctx) => {
        if (ctx.initial.path !== path || ctx.initial.unit !== unit.id)
          throw Error('Putanja ili vježba ne odgovara dodjeli.');
        if (live) setContext(ctx);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [path, unit.id, assignment, copy]);
  return context ? (
    <>{open(context)}</>
  ) : (
    <section className="g4-panel">
      {error ? <p role="alert">{error}</p> : <p>Otvaranje školske revizije…</p>}
      <a href={appAsset('school.html')}>Školski račun</a>
    </section>
  );
}
export function SchoolControls({
  draft,
  state,
  onState,
  onRemote,
  run,
  busy,
}: {
  draft: Draft;
  state: SchoolState;
  onState: (s: SchoolState) => void;
  onRemote: (d: Draft) => void;
  run: (task: () => Promise<void>) => void;
  busy: boolean;
}) {
  const [file, setFile] = useState<File>(),
    [without, setWithout] = useState(false);
  const saved = useMemo(() => {
    const ordered = (_: string, value: any) =>
      value && typeof value === 'object' && !Array.isArray(value)
        ? Object.fromEntries(
            Object.keys(value)
              .sort()
              .map((k) => [k, value[k]]),
          )
        : value;
    return (
      !state.pending &&
      JSON.stringify(documentOf(draft, state.documentId), ordered) === JSON.stringify(state.baseline, ordered)
    );
  }, [draft, state.baseline, state.pending, state.documentId]);
  const transmit = (finish: boolean) =>
    run(async () => {
      let next = state.pending
        ? state
        : await school.queue(
            state,
            documentOf(draft, state.documentId),
            finish,
            file ? await encodeWord(file) : undefined,
          );
      onState(next);
      next = (await school.deliver(next.key))!;
      onState(next);
    });
  return (
    <section className="g4-panel">
      <h2 id="g4-predaja" tabIndex={-1}>Školska dodjela</h2>
      <p>
        {state.locked ? 'Zaključana predaja' : 'Otvoreni pokušaj'} · revizija {state.revision}. {state.notes}
      </p>
      {state.word && <p>Predani Word · {state.word}</p>}
      <SchoolGrading
        binding={{ origin: location.origin, userId: state.userId, attemptId: state.attemptId }}
        revision={state.revision}
        saved={saved || state.locked}
        rubric={state.rubric}
        initialGrade={state.report}
        onResult={(g) => {
          void school.rememberGrade(state.key, state.revision, g).catch(() => {});
        }}
      />
      {!state.locked && (
        <fieldset disabled={busy}>
          <legend>Spremanje i predaja na školski poslužitelj</legend>
          {state.pending ? (
            <p>Zahtjev je spremljen i čeka potvrdu. Ponovljeno slanje koristi istu oznaku.</p>
          ) : (
            <>
              <button onClick={() => transmit(false)}>Spremi školsku reviziju</button>
              <label>
                {draft.bench?'Dodatni Word zapisnik (po želji)':'Popunjeni Word zapisnik'}
                <input type="file" accept=".docx" onChange={(e) => setFile(e.target.files?.[0])} />
              </label>
              {!draft.bench&&<label>
                <input type="checkbox" checked={without} onChange={(e) => setWithout(e.target.checked)} />
                Word ću dopuniti nakon dogovora s nastavnikom.
              </label>}
            </>
          )}
          <button disabled={!state.pending && !draft.bench && !file && !without} onClick={() => transmit(true)}>
            {state.pending ? 'Ponovi slanje zahtjeva' : 'Predaj i zaključaj reviziju'}
          </button>
        </fieldset>
      )}
      {!state.locked && (
        <details>
          <summary>Učitaj posljednju školsku reviziju</summary>
          <p>Time se lokalni rad zamjenjuje odabranom školskom revizijom. Prvo možeš izvesti svoj JSON.</p>
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                const remote = await school.refresh(state);
                onState(remote);
                onRemote(schoolDraft(remote.baseline));
              })
            }
          >
            Učitaj s poslužitelja
          </button>
        </details>
      )}
      <a href={appAsset('school.html')}>Povratak u školski račun</a>
    </section>
  );
}
