import { readPacking, type PackingWorksheet } from './packingWorksheet';
import { course, exerciseById, type ExerciseId } from './course';
import { referenceWires, starterProgram } from './exercises';
import { devices, validateWires, type Wire } from './panel';
import { compile, validateProgram, type Language, type Program } from './program';
import type { Event } from './runtime';

export interface Prediction {
  output: '' | '0' | '1';
  lamp: '' | '0' | '1';
  terminal: string;
}
export interface Project {
  format: 'labos-plc-panel';
  version: 1;
  model: 'PLC-700-R4';
  rubric: 1;
  exercise: ExerciseId;
  language: Language;
  wires: Wire[];
  program: Program;
  prediction: Prediction;
  events: Event[];
  packing?: PackingWorksheet;
  series?: Partial<Record<'normal' | 'interrupted', Event[]>>;
}
export function blankProject(exercise: ExerciseId, language: Language = 'LAD'): Project {
  return {
    format: 'labos-plc-panel',
    version: 1,
    model: 'PLC-700-R4',
    rubric: 1,
    exercise,
    language,
    // The final assignment reuses the input circuits. Pupils connect the four loads.
    wires: exercise === 'PLC10' ? referenceWires(exercise).filter(([from]) => !/^Q[1-4]\.2$/.test(from)) : [],
    program: starterProgram(exercise),
    prediction: { output: '', lamp: '', terminal: '' },
    events: [],
  };
}
export function parsePlcProject(input: unknown): Project {
  const p = input as Project;
  if (
    !p ||
    p.format !== 'labos-plc-panel' ||
    p.version !== 1 ||
    p.model !== 'PLC-700-R4' ||
    p.rubric !== 1 ||
    !exerciseById(p.exercise) ||
    !['LAD', 'FBD'].includes(p.language)
  )
    throw Error('Odaberi valjan projekt za PLC panel R4.');
  validateWires(p.wires);
  validateProgram(p.program);
  if (
    !p.prediction ||
    !['', '0', '1'].includes(p.prediction.output) ||
    !['', '0', '1'].includes(p.prediction.lamp) ||
    typeof p.prediction.terminal !== 'string' ||
    p.prediction.terminal.length > 32
  )
    throw Error('Nevaljan odgovor za dijagnostiku.');
  const series = p.series;
  const records = [p.events];
  if (series !== undefined) {
    if (
      p.exercise !== 'PLC10' ||
      !series ||
      Array.isArray(series) ||
      typeof series !== 'object' ||
      Object.keys(series).some((k) => k !== 'normal' && k !== 'interrupted')
    )
      throw Error('Neispravan zapis serija.');
    records.push(...Object.values(series));
  }
  for (const events of records) checkEvents(events);
  if (records.some((events) => events.length)) compile(p.program, p.language);
  const { format, version, model, rubric, exercise, language, wires, program, prediction, events } = p;
  return {
    format,
    version,
    model,
    rubric,
    exercise,
    language,
    wires,
    program,
    prediction,
    events,
    ...(series ? { series } : {}),
    ...(exercise === 'PLC10' && p.packing !== undefined && {packing:readPacking(p.packing)}),
  };
}
function checkEvents(events: Event[]) {
  if (!Array.isArray(events) || events.length > 2400) throw Error('Predug ili neispravan zapis pokusa.');
  let cycles = 0;
  for (const event of events) {
    if (
      !event?.controls ||
      typeof event.controls.power !== 'boolean' ||
      !Number.isSafeInteger(event.cycles) ||
      event.cycles < 1 ||
      !Object.entries(event.controls).every(
        ([key, value]) => (key === 'power' || devices.some((d) => d === key)) && typeof value === 'boolean',
      )
    )
      throw Error('Nevaljane radnje u zapisu pokusa.');
    cycles += event.cycles;
  }
  if (cycles > 3600) throw Error('Jedan zapis može sadržavati najviše 3600 ciklusa.');
}
export function readProjectText(text: string) {
  if (new TextEncoder().encode(text).length > 512 * 1024) throw Error('Najveća veličina projekta je 512 KiB.');
  return parsePlcProject(JSON.parse(text));
}
export function plcUrl(exercise: ExerciseId = course[0].id, language?: Language, example = false) {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('plc', exercise);
  if (language) url.searchParams.set('jezik', language);
  if (example) url.searchParams.set('plcOgled', '1');
  return url;
}
