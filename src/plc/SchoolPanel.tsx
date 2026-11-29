import { useEffect, useRef, useState } from 'react';
import { appAsset } from '../platform/assets';
import { GradingReport } from '../platform/SchoolGrading';
import { encodeWord } from '../platform/CollectionSubmission';
import { download } from '../project/archive';
import { loadDraft } from './drafts';
import type { Project } from './project';
import {
  deliverSchoolProject,
  openSchoolPanel,
  queueSchoolProject,
  refreshSchoolPanel,
  schoolRecord,
  type SchoolPanelState,
} from './school';
import { Workspace } from './Workspace';

export function SchoolEntry({ id }: { id: number }) {
  const [opening, setOpening] = useState<{
      project: Project;
      key: string;
      revision: number;
      school?: SchoolPanelState;
    }>(),
    [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    void (async () => {
      if (!Number.isSafeInteger(id) || id < 1) throw Error('Neispravna oznaka školske dodjele.');
      const { state, staff, staffKey } = await openSchoolPanel(id);
      const key = state?.key ?? staffKey!,
        base = state?.baseline ?? staff!;
      const draft = await loadDraft(key);
      if (live)
        setOpening({
          project: state?.locked ? base : (draft?.project ?? base),
          key,
          revision: draft?.revision ?? 0,
          school: state,
        });
    })().catch((e) => {
      if (live) setError((e as Error).message);
    });
    return () => {
      live = false;
    };
  }, [id]);
  if (!opening)
    return (
      <main className="plc-loading">
        <h1>Školska PLC vježba</h1>
        <p role="status">{error || 'Otvaranje školskog pokušaja…'}</p>
        {error && <a href={appAsset('school.html#school-work')}>Školski račun i vježbe</a>}
      </main>
    );
  return (
    <Workspace
      starting={opening.project}
      draftKey={opening.key}
      revision={opening.revision}
      school={opening.school}
    />
  );
}

export function SchoolDelivery({
  state,
  update,
  snapshot,
  accept,
}: {
  state: SchoolPanelState;
  update: (s: SchoolPanelState) => void;
  snapshot: () => Project;
  accept: (p: Project) => void;
}) {
  const [file, setFile] = useState<File>(),
    [later, setLater] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  const inFlight = useRef(false);
  async function send(action: 'retry' | 'save' | 'finish') {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      if (action !== 'retry') {
        const word = action === 'finish' && file ? await encodeWord(file) : undefined;
        if (action === 'finish' && !word && !later)
          throw Error('Priloži popunjeni Word ili označi dopunu dokaza.');
        update(await queueSchoolProject(state, snapshot(), action === 'finish', word));
      }
      if (!navigator.onLine) {
        setMessage('Zahtjev je spremljen na uređaju. Poslat će se po povratku mreže dok je pokušaj otvoren.');
        return;
      }
      const confirmed = await deliverSchoolProject(state.key);
      if (confirmed) {
        update(confirmed);
        setMessage(
          confirmed.locked
            ? 'Predaja je zaključana.'
            : 'Školska revizija ' + confirmed.revision + ' je spremljena.',
        );
      }
    } catch (e) {
      const record = await schoolRecord(state.key);
      if (record) update(record);
      setMessage((e as Error).message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!state.pending) return;
    const online = () => void send('retry');
    window.addEventListener('online', online);
    if (navigator.onLine) online();
    return () => window.removeEventListener('online', online);
  }, [state.key, state.pending?.id]);
  async function refresh() {
    if (inFlight.current) return;
    const unsent = !!state.pending || JSON.stringify(snapshot()) !== JSON.stringify(state.baseline);
    if (
      unsent &&
      !window.confirm(
        'Učitati školsku reviziju i zamijeniti lokalne izmjene? Svoj pokus možeš prvo izvesti kao JSON.',
      )
    )
      return;
    inFlight.current = true;
    setBusy(true);
    try {
      const remote = await refreshSchoolPanel(state);
      accept(remote.baseline);
      update(remote);
      setMessage('Učitana je školska revizija ' + remote.revision + '.');
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="plc-section plc-school">
      <h2>
        {state.locked ? 'Zaključana školska predaja' : 'Školski pokušaj'} · r{state.revision}
      </h2>
      {state.notes && <p>{state.notes}</p>}
      {state.pending && (
        <p role="status">{state.pending.finish ? 'Predaja čeka potvrdu.' : 'Spremanje čeka potvrdu.'}</p>
      )}
      {state.locked ? (
        <>
          <p>
            {state.baseline.exercise} · predani jezik {state.baseline.language} · predaja #{state.submissionId}
          </p>
          {state.word ? (
            <a
              download
              href={appAsset(
                'api/index.php?action=submission-word&id=' + state.attemptId + '&revision=' + state.revision,
              )}
            >
              Preuzmi predani Word · {state.word}
            </a>
          ) : (
            <p>Word s dokazima označen je za dopunu.</p>
          )}
          <button
            onClick={() =>
              download(
                state.baseline.exercise + '-r' + state.revision + '.json',
                JSON.stringify(state.baseline, null, 2),
                'application/json',
              )
            }
          >
            Izvezi predanu snimku
          </button>
        </>
      ) : (
        <fieldset disabled={busy || !!state.pending}>
          <legend>Predaja</legend>
          <button onClick={() => void send('save')}>Spremi školsku reviziju</button>
          <label>
            Popunjeni Word
            <input
              type="file"
              accept=".docx"
              onChange={(e) => {
                setFile(e.target.files?.[0]);
                setLater(false);
              }}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={later}
              disabled={!!file}
              onChange={(e) => setLater(e.target.checked)}
            />{' '}
            Word ću dostaviti u dopuni
          </label>
          <button disabled={!file && !later} onClick={() => void send('finish')}>
            Zaključi i predaj
          </button>
        </fieldset>
      )}
      <div className="plc-actions">
        {state.pending && (
          <button disabled={busy} onClick={() => void send('retry')}>
            Ponovi slanje
          </button>
        )}
        <button disabled={busy} onClick={() => void refresh()}>
          Učitaj školsku reviziju
        </button>
        <a href={appAsset('school.html#school-work')}>Moje dodjele</a>
      </div>
      {state.report && <GradingReport grading={state.report} />}
      <p role="status">{message}</p>
    </section>
  );
}
