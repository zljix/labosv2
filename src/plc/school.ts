import { SchoolApi, SchoolApiError } from '../platform/schoolSync';
import { parsePlcProject, type Project } from './project';

export interface SchoolPanelState {
  key: string;
  userId: number;
  assignmentId: number;
  attemptId: number;
  target: string;
  documentId: string;
  revision: number;
  locked: boolean;
  baseline: Project;
  notes: string;
  report?: any;
  word?: string;
  submissionId?: number;
  pending?: {
    id: string;
    base: number;
    project: Project;
    finish: boolean;
    word?: { name: string; base64: string };
    savedRevision?: number;
  };
}
let opening: Promise<IDBDatabase> | undefined;
function database() {
  if (!opening)
    opening = new Promise((resolve, reject) => {
      const request = indexedDB.open('labos-r4-skola:' + location.pathname.replace(/index\.html$/, ''), 1);
      request.onupgradeneeded = () => request.result.createObjectStore('attempts', { keyPath: 'key' });
      request.onsuccess = () => {
        request.result.onversionchange = () => {
          request.result.close();
          opening = undefined;
        };
        resolve(request.result);
      };
      request.onerror = () => {
        opening = undefined;
        reject(request.error);
      };
    });
  return opening;
}
async function transaction(
  key: string,
  change?: (old?: SchoolPanelState) => SchoolPanelState,
): Promise<SchoolPanelState | undefined> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('attempts', change ? 'readwrite' : 'readonly'),
      store = tx.objectStore('attempts'),
      request = store.get(key);
    let value: SchoolPanelState | undefined, reason: unknown;
    request.onsuccess = () => {
      try {
        value = request.result;
        if (change) {
          value = change(value);
          store.put(value);
        }
      } catch (e) {
        reason = e;
        tx.abort();
      }
    };
    tx.oncomplete = () => resolve(value);
    tx.onabort = () => reject(reason ?? tx.error ?? Error('Prekinuto spremanje školskog pokušaja.'));
    tx.onerror = () => {};
  });
}
export const schoolRecord = (key: string) => transaction(key);
function fromServer(work: any): SchoolPanelState {
  const baseline = parsePlcProject(work.snapshot.project);
  return {
    key: 'skola/' + work.attempt.studentId + '/' + work.attempt.id,
    userId: work.attempt.studentId,
    attemptId: work.attempt.id,
    assignmentId: work.assignment.id,
    target: work.assignment.target,
    documentId: work.snapshot.project.id,
    revision: work.snapshot.revision,
    locked: work.attempt.status === 'locked',
    baseline,
    report: work.snapshot.grading,
    notes: work.assignment.task.definition.teacherNotes ?? '',
    word: work.submission?.word?.name,
    submissionId: work.submission?.id,
  };
}
export async function openSchoolPanel(assignmentId: number, api = new SchoolApi()) {
  const tabKey = 'labos-r4-dodjela:' + location.pathname + ':' + assignmentId;
  try {
    const session = await api.session();
    if (session.user.role !== 'student') {
      const { assignment } = await api.request('assignment&id=' + assignmentId);
      return {
        staff: parsePlcProject(assignment.starter),
        staffKey: 'pregled/' + session.user.id + '/' + assignmentId,
      };
    }
    const work = await api.request('begin-attempt', { assignmentId }),
      remote = fromServer(work);
    const state = await transaction(remote.key, (old) => {
      if (!old || (remote.locked && !old.pending)) return remote;
      // Another tab may have saved online. Keep the base of our unsent draft and let the server resolve competing saves.
      if (old.pending || old.revision !== remote.revision)
        return { ...old, report: old.revision === remote.revision ? remote.report : old.report };
      return remote;
    });
    sessionStorage.setItem(tabKey, remote.key);
    return { state: state! };
  } catch (e) {
    if (e instanceof SchoolApiError && e.code !== 'unavailable') {
      sessionStorage.removeItem(tabKey);
      throw e;
    }
    const key = sessionStorage.getItem(tabKey),
      cached = key && (await schoolRecord(key));
    if (cached && cached.assignmentId === assignmentId) return { state: cached };
    throw e;
  }
}
export async function queueSchoolProject(
  state: SchoolPanelState,
  project: Project,
  finish: boolean,
  word?: { name: string; base64: string },
) {
  const key = crypto.randomUUID(),
    clean = parsePlcProject(project);
  return (await transaction(state.key, (old) => {
    if (!old || old.documentId !== state.documentId || old.locked || old.revision !== state.revision)
      throw Error('Školska se revizija promijenila. Preuzmi posljednju školsku reviziju.');
    if (old.pending) throw Error('Školski zahtjev već čeka potvrdu.');
    if (
      clean.exercise !== old.baseline.exercise ||
      (old.target !== 'plc-choice' && old.target !== 'plc-' + clean.language.toLowerCase())
    )
      throw Error('Ova dodjela zahtijeva zadanu vježbu i jezik.');
    return { ...old, pending: { id: key, base: old.revision, project: clean, finish, word } };
  }))!;
}
export async function deliverSchoolProject(
  key: string,
  api: Pick<SchoolApi, 'session' | 'request'> = new SchoolApi(),
) {
  const state = await schoolRecord(key),
    op = state?.pending;
  if (!state || !op) return state;
  await api.session(state.userId);
  let revision = op.savedRevision;
  if (revision === undefined) {
    const response = await api.request('save-work', {
      attemptId: state.attemptId,
      expectedRevision: op.base,
      requestKey: op.id + '-save',
      project: { ...op.project, id: state.documentId, target: state.target },
    });
    revision = response.saved.revision as number;
    const saved = await transaction(key, (old) => {
      if (!old || old.pending?.id !== op.id) return old ?? state;
      return {
        ...old,
        revision: revision!,
        baseline: op.project,
        report: response.saved.grading,
        pending: op.finish ? { ...old.pending, savedRevision: revision } : undefined,
      };
    });
    if (!op.finish || saved?.pending?.id !== op.id) return saved;
  }
  const work = await api.request('finish-attempt', {
    attemptId: state.attemptId,
    expectedRevision: revision,
    requestKey: op.id + '-finish',
    ...(op.word ? { word: op.word } : { needsEvidence: true }),
  });
  const confirmed = fromServer(work);
  return transaction(key, (old) => (old?.pending?.id === op.id ? confirmed : (old ?? confirmed)));
}
export async function refreshSchoolPanel(state: SchoolPanelState, api = new SchoolApi()) {
  await api.session(state.userId);
  const remote = fromServer(await api.request('attempt&id=' + state.attemptId));
  return (await transaction(state.key, (old) => {
    if (old?.pending && old.pending.id !== state.pending?.id)
      throw Error('Druga kartica ima zahtjev u tijeku.');
    return remote;
  }))!;
}
