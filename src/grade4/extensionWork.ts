import {readVoicePrecheck,type VoicePrecheck} from './voicePrecheck';
import type {PathId} from './catalog';
import {
  extensionConfig, gradeExtension, runExtension, type ExtensionId, type ExtensionSettings, type ExtensionSlot,
} from './extensionScenarios';

export const traceSlots = ['A', 'B', 'N'] as const;
export type ExtensionWork = {
  revision: 1;
  precheck?: VoicePrecheck;
  slot: ExtensionSlot;
  settings: ExtensionSettings;
  captures: Partial<Record<ExtensionSlot, ExtensionSettings>>;
  prediction: string;
  one: string;
  two: string;
  comparison: string;
  selected: Partial<Record<ExtensionSlot, number>>;
};

export function newExtensionWork(id: ExtensionId, path: PathId): ExtensionWork {
  return {revision: 1, slot: 'A', settings: Object.fromEntries(extensionConfig(id,path).settings.map(s => [s.key,s.initial])),
    captures: {}, prediction:'', one:'', two:'', comparison:'', selected:{}};
}

function object(value:unknown): Record<string,unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Neispravan zapis radionice.');
  return value as Record<string,unknown>;
}

export function readExtensionWork(id: ExtensionId, path:PathId, value:unknown): ExtensionWork {
  const clean = newExtensionWork(id,path);
  if (value === undefined) return clean;
  const raw = object(value);
  if (raw.revision !== 1 || !traceSlots.some(slot => slot === raw.slot)) throw Error('Nepoznata revizija pokusa.');
  clean.slot = raw.slot as ExtensionSlot;
  if (raw.precheck !== undefined) {
    if (id !== 'Z3.5' || path !== 'us2') throw Error('Predprovjera zaslona pripada radionici US 2 Z3.5.');
    clean.precheck=readVoicePrecheck(raw.precheck);
  }
  function readSettings(value:unknown) {
    const source = object(value), settings: ExtensionSettings = {};
    for (const field of extensionConfig(id,path).settings) {
      const v = source[field.key];
      if (typeof v !== 'string' || v.length > 256 || (field.options && !field.options.includes(v)))
        throw Error('Neispravna postavka pokusa.');
      settings[field.key] = v;
    }
    return settings;
  }
  clean.settings = readSettings(raw.settings);
  const captures = object(raw.captures), selected = object(raw.selected);
  for (const slot of traceSlots) {
    if (captures[slot] === undefined) continue;
    const settings = readSettings(captures[slot]);
    const trace = runExtension(id,slot,settings,path);
    clean.captures[slot] = settings;
    const row = selected[slot];
    if (typeof row === 'number' && Number.isInteger(row) && row >= 0 && row < trace.rows.length)
      clean.selected[slot] = row;
  }
  for (const key of ['prediction','one','two','comparison'] as const) {
    const answer = raw[key];
    if (typeof answer !== 'string' || answer.length > 2000) throw Error('Neispravan odgovor radionice.');
    clean[key] = answer;
  }
  return clean;
}

export function extensionResults(id:ExtensionId,path:PathId,work:ExtensionWork) {
  const {A,B,N} = work.captures;
  const grades = gradeExtension(id,A,B,N,work,path);
  if (A && B && grades[4]) {
    const rowsA=runExtension(id,'A',A,path).rows, rowsB=runExtension(id,'B',B,path).rows;
    const columns = id==='Z3.5' ? [3,4] : id==='Z6.6' ? [7] : [5];
    const first = rowsA.findIndex((row,i)=>rowsB[i] && columns.some(c=>row[c] !== rowsB[i][c]));
    grades[4] = first >= 0 && work.selected.A === first && work.selected.B === first;
  }
  return grades;
}

export const traceSlotTitle = {A:'Pokus A', B:'Pokus B', N:'Neovisna provjera'};
