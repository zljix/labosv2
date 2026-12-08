import { parsePlcProject as parseR4, type Project as R4Project, type Prediction } from '../legacy/r4/project';
import { compile, validateProgram, type Program, type Language } from '../legacy/r4/program';
import { digitalControls, R5_MODEL, R5_SCAN_MS, r5JackByTag, validateR5Wires, type R5Controls } from '../profiles/r5';
import type { R5Event } from '../profiles/runtime-r5';
import type { Wire } from '../legacy/r4/panel';

export const r5ExerciseIds = ['PLC01','PLC02','PLC03','PLC04','PLC05','PLC10'] as const;
export type R5ExerciseId = (typeof r5ExerciseIds)[number];
export interface R5Experiment {
  language: Language;
  wires: Wire[];
  program: Program;
  events: R5Event[];
}
export interface R5Project {
  format: 'labos-plc-panel';
  version: 2;
  model: typeof R5_MODEL;
  rubric: 2;
  engineVersion: '2.0.0';
  exercise: R5ExerciseId;
  language: Language;
  scanMs: typeof R5_SCAN_MS;
  wires: Wire[];
  program: Program;
  prediction: Prediction;
  events: R5Event[];
  series?: Partial<Record<'normal' | 'interrupted', R5Event[]>>;
  experiments?: Partial<Record<'A' | 'B', R5Experiment>>;
}
export type VersionedPlcProject = R4Project | R5Project;

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Nevaljan PLC zapis.');
  return value as Record<string, unknown>;
}
function boolean(value: unknown): value is boolean { return typeof value === 'boolean'; }
function voltage(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 10;
}
const permittedControls: ReadonlySet<string> = new Set([
  ...digitalControls, 'main','s0','p1','p2','hmiAck','hmiReset',
]);
function parseControls(raw: unknown): R5Controls {
  const c = object(raw);
  if (!boolean(c.main) || !boolean(c.s0) || !voltage(c.p1) || !voltage(c.p2) ||
      Object.entries(c).some(([k,v]) => !permittedControls.has(k) ||
        (k !== 'p1' && k !== 'p2' && !boolean(v))))
    throw Error('Nevaljane radnje na panelu R5.');
  return { ...c, main: c.main, s0: c.s0, p1: c.p1, p2: c.p2 };
}
function parseEvents(raw: unknown): R5Event[] {
  if (!Array.isArray(raw) || raw.length > 2400) throw Error('Nevaljan ili predug R5 trag.');
  let total = 0;
  return raw.map(item => {
    const e = object(item), controls = parseControls(e.controls);
    const cycles = e.cycles;
    if (typeof cycles !== 'number' || !Number.isSafeInteger(cycles) || cycles < 1 ||
        (e.resetProtection !== undefined && (!boolean(e.resetProtection) || (e.resetProtection && controls.s0))) ||
        Object.keys(e).some(k => !['controls','cycles','resetProtection'].includes(k)))
      throw Error('Nevaljan R5 događaj.');
    total += cycles;
    if (total > 3600) throw Error('Najviše 3600 ciklusa po zapisu.');
    return { controls, cycles, ...(e.resetProtection !== undefined && { resetProtection: e.resetProtection as boolean }) };
  });
}
function validateR5Program(program: Program, exercise: R5ExerciseId) {
  validateProgram(program);
  const tags = [
    ...program.lad.flatMap(r => [...r.groups.flat().map(c => c.tag), r.reset.tag]),
    ...program.fbd.filter(b => b.kind === 'IN').map(b => b.tag),
  ];
  if (tags.some(t => ['F3','F4'].includes(t) || (exercise !== 'PLC10' && ['F1','F2'].includes(t))))
    throw Error('R5 ne koristi TDE F3/F4. ACK i RESET dopušteni su u PLC10.');
}
function parseExperiment(input: unknown, exercise: R5ExerciseId): R5Experiment {
  const x = object(input);
  if (x.language !== 'LAD' && x.language !== 'FBD') throw Error('Nevaljan jezik pokusa R5.');
  const program = x.program as Program;
  validateR5Program(program, exercise);
  const events = parseEvents(x.events);
  if (!events.length) throw Error('Pokus treba sadržavati najmanje jedan ciklus.');
  compile(program, x.language);
  return { language: x.language, wires: validateR5Wires(x.wires),
    program: structuredClone(program), events };
}
export function parseR5Project(input: unknown): R5Project {
  const p = object(input);
  if (p.format !== 'labos-plc-panel' || p.version !== 2 || p.model !== R5_MODEL ||
      p.rubric !== 2 || p.engineVersion !== '2.0.0' || p.scanMs !== R5_SCAN_MS ||
      !r5ExerciseIds.some(id => id === p.exercise) || (p.language !== 'LAD' && p.language !== 'FBD'))
    throw Error('Odaberi valjan projekt PLC-700 R5, verzija 2.');
  const exercise = p.exercise as R5ExerciseId;
  const wires = validateR5Wires(p.wires);
  const program = p.program as Program;
  validateR5Program(program, exercise);
  const pred = object(p.prediction);
  if (!['','0','1'].some(v => v === pred.output) || !['','0','1'].some(v => v === pred.lamp) ||
      typeof pred.terminal !== 'string' || (pred.terminal !== '' && !r5JackByTag.has(pred.terminal)))
    throw Error('Nevaljan odgovor za R5 dijagnostiku.');
  const prediction = { output: pred.output, lamp: pred.lamp, terminal: pred.terminal } as Prediction;
  const events = parseEvents(p.events);
  let series: R5Project['series'];
  if (p.series !== undefined) {
    if (exercise !== 'PLC10') throw Error('Serije su namijenjene PLC10.');
    const stored = object(p.series);
    if (Object.keys(stored).some(k => k !== 'normal' && k !== 'interrupted'))
      throw Error('Neispravne oznake R5 serija.');
    series = {};
    if (stored.normal !== undefined) series.normal = parseEvents(stored.normal);
    if (stored.interrupted !== undefined) series.interrupted = parseEvents(stored.interrupted);
  }
  let experiments: R5Project['experiments'];
  if (p.experiments !== undefined) {
    const stored = object(p.experiments);
    if (Object.keys(stored).some(k => k !== 'A' && k !== 'B')) throw Error('Nevaljane oznake pokusa R5.');
    experiments = {};
    if (stored.A !== undefined) experiments.A = parseExperiment(stored.A, exercise);
    if (stored.B !== undefined) experiments.B = parseExperiment(stored.B, exercise);
  }
  if (events.length || Object.values(series ?? {}).some(e => e.length)) compile(program, p.language);
  return { format: 'labos-plc-panel', version: 2, model: R5_MODEL, rubric: 2,
    engineVersion: '2.0.0', exercise, language: p.language, scanMs: R5_SCAN_MS,
    wires, program: structuredClone(program), prediction, events, ...(series && {series}), ...(experiments && {experiments}) };
}
// Do not use in the active school parser until both rubrics and assignment routing
// have been implemented. Never silently convert a legacy v1 record to v2.
export function parseVersionedPlcProject(raw: unknown): VersionedPlcProject {
  const p = object(raw);
  if (p.model === R5_MODEL && p.version === 2) return parseR5Project(p);
  return parseR4(p);
}
export function readVersionedPlcProject(text: string): VersionedPlcProject {
  if (new TextEncoder().encode(text).length > 512 * 1024) throw Error('Najveća veličina projekta je 512 KiB.');
  return parseVersionedPlcProject(JSON.parse(text));
}
