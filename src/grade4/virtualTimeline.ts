import type { Frame, Inputs, Value } from './scenarios';

// A virtual clock supplies the same sample instants in both experiments.
// A fault changes inputs only; no wall clock, network or random source is used.
export type TimelineEvent = Readonly<{ atMs: number; changes: Readonly<Inputs> }>;
export type TimelineFault = Readonly<{
  startMs: number;
  endMs: number; // exclusive
  changes: Readonly<Inputs>;
}>;
const MAX_STEPS = 200; // readExperiments accepts at most 200 saved inputs.
const MAX_FIELDS = 20; // includes vrijeme.
const RESERVED = new Set(['vrijeme', '__proto__', 'constructor', 'prototype']);
const validTime = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
const validValue = (v: unknown): v is Value => v === null || typeof v === 'boolean' ||
  (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.length <= 256);
const safeProperty = (k: unknown): k is string => typeof k === 'string' && k.length > 0 && k.length <= 64 &&
  !['__proto__','constructor','prototype'].includes(k);
const validKey = (k: unknown): k is string => safeProperty(k) && !RESERVED.has(k);

// Accept ordinary JSON data records (including null-prototype dictionaries), not
// class instances, getters, hidden fields or symbols. Never evaluate an accessor.
function dataRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Neispravan zapis: '+label);
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) throw Error('Neispravan zapis: '+label);
  for (const k of Reflect.ownKeys(value)) {
    const d = Object.getOwnPropertyDescriptor(value,k)!;
    if (typeof k !== 'string' || !d.enumerable || !Object.hasOwn(d,'value')) throw Error('Neispravan zapis: '+label);
  }
  return value as Record<string, unknown>;
}
function denseList(value: unknown, min: number, max: number, message: string): asserts value is unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value)!==Array.prototype ||
      value.length < min || value.length > max || Reflect.ownKeys(value).length!==value.length+1) throw Error(message);
  for (let i=0;i<value.length;i++) {
    const d=Object.getOwnPropertyDescriptor(value,String(i));
    if (!d || !d.enumerable || !Object.hasOwn(d,'value')) throw Error(message);
  }
}
function copyChanges(changes: unknown): Inputs {
  const record=dataRecord(changes,'pobude');
  const entries=Object.entries(record);
  if (entries.length >= MAX_FIELDS) throw Error('Previše polja u koraku.');
  for (const [k,v] of entries) {
    if (!validKey(k) || !validValue(v)) throw Error('Neispravan ulaz: '+k);
  }
  // JSON persistence cannot distinguish -0 from 0; canonicalize before replay.
  return Object.fromEntries(entries.map(([k,v])=>[k,Object.is(v,-0)?0:v])) as Inputs;
}
function validateTime(n: unknown): asserts n is number {
  if (!validTime(n)) throw Error('Virtualno vrijeme mora biti nenegativan cijeli broj u ms.');
}
function readEvent(value: unknown): TimelineEvent {
  const e=dataRecord(value,'događaj');
  if (Object.keys(e).length!==2 || !Object.hasOwn(e,'atMs') || !Object.hasOwn(e,'changes')) throw Error('Neispravan događaj.');
  validateTime(e.atMs);
  return {atMs:e.atMs===0?0:e.atMs,changes:copyChanges(e.changes)};
}
function readFault(value: unknown): TimelineFault {
  const f=dataRecord(value,'kvar');
  if (Object.keys(f).length!==3 || !Object.hasOwn(f,'startMs') || !Object.hasOwn(f,'endMs') || !Object.hasOwn(f,'changes')) throw Error('Neispravan kvar.');
  validateTime(f.startMs); validateTime(f.endMs);
  const changes=copyChanges(f.changes);
  if (f.endMs <= f.startMs || !Object.keys(changes).length) throw Error('Prazan interval ili kvar bez pobude.');
  return {startMs:f.startMs===0?0:f.startMs,endMs:f.endMs,changes};
}

/** Events are persistent changes; their times must be strictly increasing.
 * Fault overrides apply only on [startMs,endMs) and never change the sample times.
 * Overlapping faults are permitted only when they affect distinct fields.
 * This API handles virtual sampled instants, not wall-clock scheduling; a fault
 * shorter than the interval and missed by every sample is explicitly rejected.
 */
export function timelineInputs(initial: Readonly<Inputs>, events: readonly TimelineEvent[],
  faults: readonly TimelineFault[] = []): Inputs[] {
  let baseline=copyChanges(initial), previous=-1;
  denseList(events,1,MAX_STEPS,'Dopušteno je 1–200 koraka.');
  denseList(faults,0,MAX_STEPS,'Dopušteno je najviše 200 kvarova.');
  const steps=events.map(readEvent), overrides=faults.map(readFault);
  for (const [i,f] of overrides.entries()) {
    for (const other of overrides.slice(0,i)) {
      if (f.startMs < other.endMs && other.startMs < f.endMs &&
          Object.keys(f.changes).some(k=>Object.hasOwn(other.changes,k))) throw Error('Preklopljeni kvarovi istog ulaza.');
    }
  }
  const result=steps.map(e=>{
    if (e.atMs <= previous) throw Error('Vremenske oznake moraju strogo rasti.');
    previous=e.atMs;
    baseline={...baseline,...e.changes};
    if (Object.keys(baseline).length >= MAX_FIELDS) throw Error('Previše polja u koraku.');
    const input: Inputs={...baseline,vrijeme:e.atMs};
    for (const f of overrides) {
      if (f.startMs <= e.atMs && e.atMs < f.endMs) {
        for (const [k,v] of Object.entries(f.changes)) {
          if (!Object.hasOwn(baseline,k)) throw Error('Kvar nepoznatog ulaza: '+k);
          input[k]=v;
        }
      }
    }
    return input;
  });
  for (const f of overrides) {
    if (!steps.some(e=>f.startMs<=e.atMs && e.atMs<f.endMs)) throw Error('Interval kvara ne obuhvaća nijedan korak.');
  }
  return result;
}

/** Make a time grid for sampling/communication experiments. */
export function sampleEvents(startMs: number, intervalMs: number, count: number,
  changesAt: (i: number, atMs: number) => Readonly<Inputs>): TimelineEvent[] {
  validateTime(startMs); validateTime(intervalMs);
  if (intervalMs===0 || !Number.isSafeInteger(count) || count<1 || count>MAX_STEPS || typeof changesAt!=='function')
    throw Error('Neispravan period ili broj uzoraka.');
  validateTime(startMs+(count-1)*intervalMs);
  return Array.from({length:count},(_,i)=>{
    const atMs=startMs+i*intervalMs;
    // Validate before copying: spreading null, strings or arrays would hide bad input.
    return {atMs,changes:copyChanges(changesAt(i,atMs))};
  });
}

/** Adapt complete existing sequenceInputs(s) rows without carrying unintended
 * old values forward. Each row must have exactly the same non-time input keys.
 * Legacy manual traces with repeated times remain outside this strict API.
 */
export function eventsFromInputs(inputs: readonly Inputs[]): TimelineEvent[] {
  denseList(inputs,1,MAX_STEPS,'Dopušteno je 1–200 koraka.');
  let schema: string[] | undefined, previous=-1;
  return inputs.map(value=>{
    const row=dataRecord(value,'korak');
    if (!Object.hasOwn(row,'vrijeme')) throw Error('Nedostaje virtualno vrijeme.');
    const {vrijeme,...changes}=row;
    validateTime(vrijeme);
    if (vrijeme<=previous) throw Error('Vremenske oznake moraju strogo rasti.');
    previous=vrijeme;
    const clean=copyChanges(changes), keys=Object.keys(clean).sort();
    if (schema && (schema.length!==keys.length || keys.some((k,i)=>schema![i]!==k)))
      throw Error('Koraci nemaju jednaku strukturu ulaza.');
    schema=keys;
    return {atMs:vrijeme===0?0:vrijeme,changes:clean};
  });
}

export type TimelineDifference = Readonly<{
  atMs: number; field: string; a: Value | undefined; b: Value | undefined; changed: boolean;
}>;
function outputValue(output: unknown, path: string[]): Value | undefined {
  let value: unknown=output;
  for (const part of path) {
    if (value===undefined || value===null) return undefined;
    const record=dataRecord(value,'izlaz');
    if (!Object.hasOwn(record,part)) return undefined;
    value=record[part];
  }
  if (!validValue(value)) throw Error('Uspoređuju se samo skalarni izlazi.');
  return value;
}
/** Compare already independently replayed frames; never award official grades here.
 * Field names may be dotted paths to scalar leaves (e.g. preglednik.vlaga).
 * Missing paths are undefined; explicit null at the selected leaf is distinct.
 * Exact comparison; exercise-specific tolerances belong to its own checker.
 */
export function compareTimeline(a: readonly Frame[], b: readonly Frame[], fields: readonly string[]): TimelineDifference[] {
  denseList(a,1,MAX_STEPS,'Neusporedivi pokusi.');
  denseList(b,1,MAX_STEPS,'Neusporedivi pokusi.');
  denseList(fields,1,MAX_FIELDS,'Neusporedivi pokusi.');
  if (a.length!==b.length || new Set(fields).size!==fields.length ||
      fields.some(k=>!safeProperty(k) || !k.split('.').every(safeProperty))) throw Error('Neusporedivi pokusi.');
  const paths=fields.map(field=>field.split('.'));
  let previous=-1;
  return a.flatMap((f,i)=>{
    const g=b[i];
    const fa=dataRecord(f,'okvir A'), fb=dataRecord(g,'okvir B');
    const ua=dataRecord(fa.input,'ulaz A'), ub=dataRecord(fb.input,'ulaz B');
    const oa=dataRecord(fa.output,'izlaz A'), ob=dataRecord(fb.output,'izlaz B');
    const atMs=Object.hasOwn(ua,'vrijeme')?ua.vrijeme:undefined;
    if (!validTime(atMs) || atMs<=previous || !Object.hasOwn(ub,'vrijeme') || atMs!==ub.vrijeme) throw Error('Pokusi nemaju istu vremensku os.');
    previous=atMs;
    return fields.map((field,j)=>{
      const x=outputValue(oa,paths[j]), y=outputValue(ob,paths[j]);
      return {atMs,field,a:x,b:y,changed:x!==y};
    });
  });
}
