import {readBook,canBook,type BookWork} from './iot/book';
import {isWorkshop} from './iot/definitions';
import {emptyWork,readWork,type WorkshopWork} from './iot/work';
import {readDoor,type DoorWork} from './doorTimer';
import {isMicroLesson,readMicro,type MicroWork} from './microComparison';
import {planRows,usLessons,usScenario} from './usPracticum';
import {busDefaults,wiring} from './touchBus';
import {calibrationDefaults,initialMapping,readMapping,runCalibration} from './touchCalibration';
import {fieldScenario,isFieldLesson} from './fieldLessons';
import {isRestStation} from '../dvosati/restEvidence';
import {isNetworkLesson,networkScenario} from './networkLesson';
import {isVoiceLesson} from './voiceLesson';
import {isTemperatureLesson, isTemperatureGraphLesson, recoverTemperatureB, temperatureSamples} from './temperatureSamples';
import {emptyBench,readBench,type BenchWork} from '../putanje/stationWorksheet';
import {fourthYear,fourthLesson} from '../putanje/plan';
import {readAttachments,type Attachment} from '../putanje/physical';
import {isStation} from '../dvosati/guide';
import {emptyStation, readStation, type StationWork} from '../dvosati/station';
import { readExperiments, type Experiments } from './experiments';
import { readTrials, type Trial } from './humidity';
import { pathUnit, courses, type PathId } from './catalog';
import { initialApi, modelSource, ormSource } from './web-source';
import { defaults, scenarios, type Inputs, type Frame } from './scenarios';

export interface Check {
  label: string;
  pass: boolean;
  actual: string;
  expected: string;
}
export interface RequestData {
  metoda: string;
  putanja: string;
  tekst: string;
}
export const defaultClientLabels = { object: 'Zapis', list: 'Popis', empty: 'Popis', error: 'Odgovor' };
export type ClientLabels = typeof defaultClientLabels;
export interface WebResponse {
  status: number;
  tijelo?: any;
}
export interface TableView {
  columns: { name: string; type: string }[];
  foreignKeys: { from: string; table: string; to: string }[];
  rows: Record<string, unknown>[];
}
export interface WebLog {
  currentProgram?: boolean;
  request: RequestData;
  response: WebResponse;
}
import {isExtension} from './extensionScenarios';
import {newExtensionWork, readExtensionWork, type ExtensionWork} from './extensionWork';
import {isPlanPilot, pilotInitial} from './planPilots';
import {readP1Work,type P1Work} from './p1Workshop';

import {readLockAudit, type LockAuditWork} from './lockAudit';

export interface Draft {
  iotWork?: WorkshopWork;
  bookWork?: BookWork;
  lockAudit?: LockAuditWork;
  traceWorksheet?: ExtensionWork;
  p1Work?: P1Work;
  format: 1;
  path: PathId;
  unit: string;
  model: string;
  api: string;
  orm: string;
  source: string;
  bytes?: Uint8Array;
  request: RequestData;
  logs: WebLog[];
  inputs: Inputs;
  frames: Frame[];
  baseline: Frame[];
  fieldA?: Frame[];
  fieldB?: Frame[];
  sketchRight?: number;
  networkA?: Frame[];
  networkB?: Frame[];
  voiceA?: Frame[];
  voiceB?: Frame[];
  temperatureA?: Frame[];
  temperatureB?: Frame[];
  prediction?: string;
  usPlan?: string[];
  microWork?: MicroWork;
  doorWork?: DoorWork;
  experiments?: Experiments;
  evidence: string[];
  origin?: string;
  previousSubmission?: number;
  importedStart?: string;
  clientLabels?: ClientLabels;
  attachments?: Attachment[];
  bench?: BenchWork;
  station?: StationWork;
  trials?: Trial[];
  interpretation?: string;
  checks: Check[];
  note: string;
}
export function fresh(path: PathId, id: string): Draft {
  if (!pathUnit(path,id)) throw Error('Vježba ne pripada odabranoj putanji.');
  const lesson=fourthLesson(path,id);
  const engine=lesson?.kind==='simulator'&&!isStation(id)&&id!=='Z5.3'?lesson.first:id;
  const s = usLessons[id] ? usScenario(id) : isFieldLesson(id) ? fieldScenario(id) : isNetworkLesson(id) ? networkScenario(id) : id === 'Z2.2' ? temperatureSamples : scenarios[engine],web=engine.startsWith('I');
  let source = s?.source ?? '';
  let inputs: Inputs = s ? { ...defaults(s), vrijeme: 1000 } : {};
  if (isPlanPilot(id)) {
    ({source,inputs} = pilotInitial(id));
  } else if (isExtension(id)) {
    source = id + ' · model 1';
    inputs = {};
  } else if (id === 'Z1.3') {
    source = wiring(4);
    inputs = {...busDefaults};
  } else if (id === 'Z1.4') {
    source = initialMapping;
    inputs = {...calibrationDefaults};
  }

  return {
    format: 1,
    path,
    unit: id,
    ...(lesson?.kind==='postaja'?{bench:emptyBench()}:{}),
    ...(isTemperatureLesson(id) ? {temperatureB: [], prediction: ''} : {}),
    ...(isWorkshop(id) ? {iotWork:emptyWork(id)} : {}),
    ...(isExtension(id) ? {traceWorksheet:newExtensionWork(id,path)} : {}),
    ...(id === 'Z5.3' ? {trials: [], interpretation: ''} : {}),
    ...(isStation(id) ? {station: emptyStation()} : {}),
    source,
    model: web ? modelSource : '',
    api: web ? initialApi(['I7.4','I8.3','I8.4','I11.3','I13.3'].includes(id) ? '' : engine) : '',
    orm: web ? ormSource : '',
    request: {
      metoda: 'POST',
      putanja: '/mjerenja',
      tekst: JSON.stringify({ uredaj: 'P1', vrijednost: 24.5, jedinica: '°C', vrijeme: 1000 }, null, 2),
    },
    inputs,
    frames: [],
    baseline: [],
    logs: [],
    evidence: [],
    checks: [],
    note: '',
  };
}
export function previousProjectUnit(path: PathId, unit: string) {
  if (path !== 'iot2') return undefined;
  const row=fourthLesson(path,unit);
  if(row?.kind==='simulator'&&row.first.startsWith('I')){
    if (unit==='I6.1') return 'I5.3';
    const prior=fourthYear(path).filter(l=>!isWorkshop(l.id)&&l.kind==='simulator'&&l.first.startsWith('I')&&l.iot2<row.iot2);
    return prior.at(-1)?.id;
  }
  const web = courses.iot2.filter(u => u.id.startsWith('I'));
  const index = web.findIndex(u => u.id === unit);
  return index > 0 ? web[index - 1].id : undefined;
}
export function transferProject(target: Draft, source: Draft): Draft {
  if (source.path !== 'iot2' || previousProjectUnit(target.path, target.unit) !== source.unit)
    throw Error('Odaberi projekt iz prethodne IoT vježbe.');
  return { ...fresh(target.path, target.unit), note: target.note, prediction:target.prediction,
    ...(source.clientLabels ? {clientLabels:{...source.clientLabels}} : {}),
    previousSubmission: undefined, model: source.model, api: source.api, orm: source.orm, bytes: source.bytes?.slice(), experiments: undefined };
}

export function jsonDraft(d: Draft) {
  let binary = '';
  for (const b of d.bytes ?? []) binary += String.fromCharCode(b);
  return JSON.stringify({ ...d, bytes: binary ? btoa(binary) : undefined }, null, 2);
}
export function importDraft(text: string, path: PathId, id: string): Draft {
  if (text.length > 8_000_000) throw Error('Datoteka je prevelika za učenički pokus.');
  const decoded = JSON.parse(text),
    v = decoded?.format === 'labos-putanje4' && decoded.version === 1 ? decoded.work : decoded,
    empty = fresh(path, id);
  if (v.format !== 1 || v.path !== path || v.unit !== id)
    throw Error('Odaberi izvoz upravo ove vježbe i putanje.');
  for (const name of ['model', 'api', 'orm', 'source', 'note'] as const) {
    if (typeof v[name] !== 'string' || v[name].length > 150000) throw Error('Oštećen izvor ili bilješka.');
    empty[name] = v[name];
  }
  if (v.clientLabels !== undefined && id.startsWith('I')) {
    if (!v.clientLabels || !Object.keys(defaultClientLabels).every(k =>
        typeof v.clientLabels[k] === 'string' && v.clientLabels[k].length <= 100))
      throw Error('Neispravan prikaz odgovora u klijentu.');
    empty.clientLabels = { ...defaultClientLabels };
    for (const k of Object.keys(defaultClientLabels) as (keyof ClientLabels)[]) empty.clientLabels[k] = v.clientLabels[k];
  }
  if(id==='I6.1' && typeof v.importedStart==='string'){
    const db=atob(v.importedStart);
    if(db.length>1048576 || !db.startsWith('SQLite format 3\0'))throw Error('Nevaljana početna baza pokusa.');
    empty.importedStart=v.importedStart;
  }
  if(Number.isSafeInteger(v.previousSubmission) && v.previousSubmission>0)empty.previousSubmission=v.previousSubmission;
  if(typeof v.origin==='string' && /^[a-f0-9-]{36}$/.test(v.origin))empty.origin=v.origin;
  if(fourthLesson(path,id)?.kind==='postaja')empty.bench=readBench(v.bench,id);
  if(fourthLesson(path,id)?.kind==='postaja'&&v.attachments!==undefined)empty.attachments=readAttachments(v.attachments);
  if(isStation(id))empty.station=readStation(v.station,id);
  if (id === 'Z5.3') {
    empty.trials = readTrials(v.trials);
    if (!['','retained','replaced','removed'].includes(v.interpretation)) throw Error('Nevaljan zaključak pokusa.');
    empty.interpretation = v.interpretation;
  }
  if (v.bytes) {
    const binary = atob(v.bytes);
    if (binary.length > 1048576 || !binary.startsWith('SQLite format 3\0'))
      throw Error('Nevaljana baza SQLite.');
    empty.bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  }
  if (
    !v.request ||
    !['GET', 'POST', 'PUT', 'DELETE'].includes(v.request.metoda) ||
    typeof v.request.putanja !== 'string' ||
    typeof v.request.tekst !== 'string'
  )
    throw Error('Oštećen zapis HTTP zahtjeva.');
  empty.request = v.request;
  if (!v.inputs || typeof v.inputs !== 'object' || Array.isArray(v.inputs))
    throw Error('Oštećen zapis ulaza.');
  for (const k of Object.keys(empty.inputs))
    if ((((id === 'Z2.2' && k === 'temperatura') || (isNetworkLesson(id) && k==='metri')) && v.inputs[k] === null) || typeof v.inputs[k] === typeof empty.inputs[k]) empty.inputs[k] = v.inputs[k];
  if ((/^I\d+\.\d+$/.test(id) || usLessons[id] || /^U9\.[123]$/.test(id) || isTemperatureLesson(id) || isFieldLesson(id) || isVoiceLesson(id) || isNetworkLesson(id) || isRestStation(id)) && v.prediction !== undefined) {
    if (typeof v.prediction !== 'string' || v.prediction.length > 2000) throw Error('Neispravan zapis predviđanja.');
    empty.prediction = v.prediction;
  }
  if (path === 'us2' && id === 'U6.2' && v.lockAudit !== undefined) empty.lockAudit = readLockAudit(v.lockAudit);
  if(path==='us2' && id==='U3.2' && v.doorWork!==undefined)empty.doorWork=readDoor(v.doorWork);
  if(path==='us2' && isMicroLesson(id) && v.microWork!==undefined)empty.microWork=readMicro(v.microWork);
  if(planRows[id] && v.usPlan!==undefined){
    if(!Array.isArray(v.usPlan)||v.usPlan.length!==3||!v.usPlan.every((x:unknown)=>typeof x==='string' && x.length<=600))throw Error('Neispravan plan provjere.');
    empty.usPlan=v.usPlan;
  }
  if(id==='Z1.2' && v.sketchRight!==undefined){
    if(!Number.isInteger(v.sketchRight)||v.sketchRight<70||v.sketchRight>319)throw Error('Nevaljan rub skice.');
    empty.sketchRight=v.sketchRight;
  }
  for (const field of ['frames', 'baseline', 'temperatureA', 'temperatureB', 'voiceA', 'voiceB', 'networkA', 'networkB', 'fieldA', 'fieldB'] as const) {
    if ((field==='fieldA'||field==='fieldB') && ((id!=='Z1.3' && id!=='Z1.4' && !isFieldLesson(id) && !usLessons[id]) || v[field]===undefined)) continue;
    if ((field === 'networkA' || field === 'networkB') && (!isNetworkLesson(id) || v[field] === undefined)) continue;
    if ((field === 'voiceA' || field === 'voiceB') && (!isVoiceLesson(id) || v[field] === undefined)) continue;
    if (field === 'temperatureA' && (!isTemperatureGraphLesson(id) || v[field] === undefined)) continue;
    if (field === 'temperatureB' && (!isTemperatureLesson(id) || v[field] === undefined)) continue;
    if (
      !Array.isArray(v[field]) ||
      v[field].length > 200 ||
      !v[field].every(
        (f: any) => f && f.input && f.output && typeof f.input === 'object' && typeof f.output === 'object',
      )
    )
      throw Error('Oštećen trag pokusa.');
    empty[field] = v[field];
  }
  if (
    !Array.isArray(v.logs) ||
    v.logs.length > 100 ||
    !v.logs.every(
      (l: any) =>
        l?.request &&
        typeof l.request.metoda === 'string' &&
        l.response &&
        Number.isInteger(l.response.status),
    )
  )
    throw Error('Oštećen HTTP dnevnik.');
  empty.logs = v.logs;
  if (
    v.evidence !== undefined &&
    (!Array.isArray(v.evidence) ||
      v.evidence.length > 16 ||
      !v.evidence.every((x: unknown) => typeof x === 'string' && x.length <= 18000))
  )
    throw Error('Oštećen zapis sheme baze.');
  empty.evidence = v.evidence ?? [];
  if (v.experiments !== undefined) empty.experiments = readExperiments(v.experiments, id.startsWith('I'));
  if (id === 'Z1.4') {
    // The mapping and measured inputs are sufficient to restore the actual observations.
    if (!readMapping(empty.source)) throw Error('Nepoznato preslikavanje koordinata.');
    if (empty.frames.length) empty.frames = runCalibration(path, empty.source, empty.frames.map(f => f.input));
    for (const slot of ['A', 'B'] as const) {
      const trial = empty.experiments?.[slot];
      if (trial?.kind === 'koraci') {
        empty[slot === 'A' ? 'fieldA' : 'fieldB'] = runCalibration(path, trial.source, trial.inputs);
      }
    }
  }
  if (v.bookWork!==undefined && path==='iot2' && canBook(id)) empty.bookWork=readBook(id,v.bookWork);
  if (isWorkshop(id)) empty.iotWork=readWork(id,v.iotWork);
  if (isExtension(id)) empty.traceWorksheet = readExtensionWork(id,path,v.traceWorksheet);
  if ((id==='Z6.3'||id==='Z6.4') && v.p1Work !== undefined) empty.p1Work = readP1Work(v.p1Work);
  // Imported client assertions are always recomputed from the restored source.
  return recoverTemperatureB(empty);
}
let connection: Promise<IDBDatabase> | undefined;
function openStore() {
  return (connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('labos-putanje-4:' + location.pathname.replace(/index\.html$/, ''), 1);
    req.onupgradeneeded = () => req.result.createObjectStore('rad');
    req.onerror = () => {
      connection = undefined;
      reject(req.error);
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        connection = undefined;
      };
      resolve(db);
    };
  }));
}
export async function readDraft(
  path: PathId,
  id: string,
  scope = 'osobni',
): Promise<{ revision: number; draft: Draft }> {
  const db = await openStore();
  return new Promise((resolve, reject) => {
    const req = db
      .transaction('rad')
      .objectStore('rad')
      .get(scope + '/' + path + '/' + id);
    req.onsuccess = () => {
      const row = req.result ?? {revision: 0, draft: fresh(path, id)};
      resolve({...row, draft: recoverTemperatureB(row.draft)});
    };
    req.onerror = () => reject(req.error);
  });
}
export async function previousDraftScopes(unit: string, userId?: number): Promise<string[]> {
  if (userId === undefined) return (await readDraft('iot2', unit)).revision ? ['osobni'] : [];
  const db = await openStore(), prefix = 'skola/' + userId + '/', suffix = '/iot2/' + unit;
  return new Promise((resolve, reject) => {
    const req = db.transaction('rad').objectStore('rad').getAllKeys(IDBKeyRange.bound(prefix, prefix + '\uffff'));
    req.onsuccess = () => resolve(req.result.filter((key): key is string => typeof key === 'string' && key.endsWith(suffix))
      .map(key => key.slice(0, -suffix.length)).sort((a,b) => Number(b.split('/').at(-1)) - Number(a.split('/').at(-1))));
    req.onerror = () => reject(req.error);
  });
}
export async function writeDraft(draft: Draft, previous: number, scope = 'osobni'): Promise<number> {
  const db = await openStore();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('rad', 'readwrite'),
      store = tx.objectStore('rad'),
      key = scope + '/' + draft.path + '/' + draft.unit,
      req = store.get(key);
    let conflict = false;
    req.onsuccess = () => {
      if ((req.result?.revision ?? 0) !== previous) {
        conflict = true;
        tx.abort();
        return;
      }
      store.put({ revision: previous + 1, draft }, key);
    };
    tx.oncomplete = () => resolve(previous + 1);
    tx.onabort = () =>
      reject(
        conflict
          ? Error(
              'Druga je kartica spremila noviju reviziju. Izvezi svoj rad ili učitaj spremljenu reviziju.',
            )
          : (tx.error ?? Error('Spremanje je prekinuto.')),
      );
  });
}
