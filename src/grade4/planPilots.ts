import { referenceProgram, referenceWires } from '../plc/exercises';
import { electrical } from '../plc/panel';
import { compile } from '../plc/program';
import { initialScan, scanMs, step } from '../plc/runtime';
import type { Draft } from './drafts';
import type { Experiments } from './experiments';
import type { Frame, Inputs } from './scenarios';

export type PlanPilot = 'PLC12' | 'U8.6';
export function isPlanPilot(id: string): id is PlanPilot {
  return id === 'PLC12' || id === 'U8.6';
}

const individual = 'Obrada nakon svakog događaja';
const grouped = 'Jedna odluka za isti trenutak';
export const pulseSource = (start: number) => 'Početak impulsa = ' + start + ' ms';
export function pilotSource(id: PlanPilot, slot: 'A' | 'B') {
  if (id === 'PLC12') return pulseSource(slot === 'A' ? 30 : 80);
  return slot === 'A' ? individual : grouped;
}

export function pilotInitial(id: PlanPilot): {source: string; inputs: Inputs} {
  return {source: pilotSource(id, 'A'), inputs: {
    predictionA: '', predictionB: '', predictionN: '', probeRan: '', firstRow: '', reason: '', measuredA: '', measuredB: '',
  }};
}

export function pilotInputs(id: PlanPilot, independent = false): Inputs[] {
  if (id === 'PLC12') {
    // At 300 ms the separate reset demonstrates the memory after the pulse.
    return [...Array.from({length: 21}, (_, i) => i * 10), 300].map(vrijeme => ({vrijeme}));
  }
  return ['mrak prvo', 'odlazak prvo'].flatMap(order =>
    ['početak', ...(order === 'mrak prvo' ? ['smračenje', 'odlazak'] : ['odlazak', 'smračenje'])].map((event, i) =>
      ({vrijeme: i === 0 ? 0 : independent && i === 2 ? 200 : 100, event, order})));
}

function sameInputs(inputs: Inputs[], expected: Inputs[]) {
  return inputs.length === expected.length && expected.every((u, i) => {
    const row = inputs[i];
    return !!row && Object.keys(row).length === Object.keys(u).length &&
      Object.entries(u).every(([k, v]) => row[k] === v);
  });
}

function runPLC(source: string, inputs: Inputs[]): Frame[] {
  const match = /^Početak impulsa = (\d{1,3}) ms$/.exec(source);
  const start = Number(match?.[1]);
  if (!Number.isInteger(start) || start < 0 || start > 160 || start % 10 || source !== pulseSource(start)) {
    throw Error('Nevaljan položaj impulsa.');
  }
  const wires = referenceWires('PLC02');
  const program = compile(referenceProgram('PLC02'), 'LAD');
  // The first modeled scan starts at zero; all subsequent scans use the panel clock.
  let scan = {...initialScan(), time: -scanMs};
  let count = 0;
  let previous = false;
  return inputs.map(input => {
    const time = Number(input.vrijeme);
    const controls = {power: true, START: time >= start && time < start + 40, STOP: time === 300};
    const sampled = time % scanMs === 0;
    if (sampled) {
      scan = step(scan, program, wires, controls);
      if (scan.sampled.I1 && !previous) count++;
      previous = scan.sampled.I1;
    }
    const panel = electrical(wires, controls, scan.image.bits, scan.panel, scan.trip);
    return {input, output: {wire: +!!panel.inputs.I1, image: +!!scan.sampled.I1, sampled, cycle: scan.index - 1,
      run: +!scan.trip, count, q: +!!scan.image.bits.Q1, lamp: +!!panel.loads.H1, reset: +controls.STOP}};
  });
}

function runLight(source: string, inputs: Inputs[]): Frame[] {
  if (source !== individual && source !== grouped) throw Error('Nepoznato pravilo obrade.');
  let lux = 320, present = true, q = false, switches = 0;
  return inputs.map((input, i) => {
    if (input.event === 'početak') { lux = 320; present = true; q = false; switches = 0; }
    if (input.event === 'smračenje') lux = 100;
    if (input.event === 'odlazak') present = false;
    const next = inputs[i + 1];
    const decide = source === individual || !next || next.order !== input.order || next.vrijeme !== input.vrijeme;
    if (decide) {
      const demand = present && lux < 200;
      if (demand !== q) switches++;
      q = demand;
    }
    return {input, output: {lux, present: +present, decide, q: +q, switches}};
  });
}

export function pilotReplay(id: PlanPilot, source: string, inputs: Inputs[]): Frame[] {
  if (!sameInputs(inputs, pilotInputs(id)) && !(id === 'U8.6' && sameInputs(inputs, pilotInputs(id, true)))) {
    throw Error('Ulazni niz ne odgovara zadanoj vremenskoj osi.');
  }
  return id === 'PLC12' ? runPLC(source, inputs) : runLight(source, inputs);
}

export const pilotColumns = (id: PlanPilot) => id === 'PLC12'
  ? ['t (ms)', 'Očitanje', 'I1 na priključku', 'I1 u slici', 'Ciklus', 'RUN', 'Broj bridova u slici', 'Q1', 'H1', 'RESET']
  : ['Redoslijed', 't (ms)', 'Događaj', 'lx', 'Prisutnost', 'Odluka', 'Relej Q', 'Broj prijelaza'];

export function pilotRow(id: PlanPilot, {input: u, output: o}: Frame): string[] {
  if (id === 'PLC12') return [u.vrijeme, o.sampled ? 'da' : '—', o.wire, o.image, o.cycle, o.run, o.count, o.q, o.lamp, o.reset].map(String);
  return [u.order, u.vrijeme, u.event, o.lux, o.present, o.decide ? 'izdana' : 'čeka skupinu', o.q, o.switches].map(String);
}

export function replayCaptured(id: PlanPilot, pair: Experiments, slot: 'A' | 'B'): Frame[] {
  const trial = pair[slot];
  if (trial?.kind !== 'koraci' || trial.source !== pilotSource(id, slot) || !sameInputs(trial.inputs, pilotInputs(id))) return [];
  return pilotReplay(id, trial.source, trial.inputs);
}

export function runPilotProbe(id: PlanPilot) {
  return pilotReplay(id, id === 'PLC12' ? pulseSource(100) : grouped, pilotInputs(id, true));
}

export function assessPilot(id: PlanPilot, source: string, pair: Experiments, answers: Inputs): boolean[] {
  const a = replayCaptured(id, pair, 'A');
  const b = replayCaptured(id, pair, 'B');
  const haveA = a.length > 0;
  const haveB = b.length > 0;
  const independent = answers.probeRan === 'da' ? runPilotProbe(id) : [];
  const firstDifference = haveA && haveB ? a.findIndex((f, index) =>
    id === 'PLC12' ? f.output.image !== b[index].output.image : f.output.q !== b[index].output.q) : -1;
  let outcomeA = false, outcomeB = false, measured = false;
  if (id === 'PLC12') {
    const samples = a.filter(f => f.output.sampled && f.input.vrijeme !== 300);
    const first = (frames: Frame[]) => frames.find(f => f.output.sampled && f.output.image === 1)?.input.vrijeme;
    outcomeA = haveA && answers.predictionA === 'nijedno' && a.some(f => f.output.wire === 1)
      && samples.every(f => f.output.image === 0);
    outcomeB = haveB && independent.length > 0 && answers.predictionB === String(first(b))
      && answers.predictionN === String(first(independent)) && independent.at(-1)?.output.q === 0;
    measured = haveB && answers.measuredA === String(a.find(f => f.input.vrijeme === 100)?.output.image)
      && answers.measuredB === String(b.find(f => f.input.vrijeme === 100)?.output.image);
  } else {
    outcomeA = haveA && answers.predictionA === 'samo mrak prvo' && a[1].output.q === 1 && a[4].output.q === 0;
    outcomeB = haveB && independent.length > 0 && answers.predictionB === 'nijedan'
      && b.every(f => f.output.q === 0) && answers.predictionN === 'samo mrak prvo'
      && independent[1].output.q === 1 && independent[4].output.q === 0;
    measured = haveA && haveB && answers.measuredA === String(a[2].output.switches)
      && answers.measuredB === String(b[2].output.switches);
  }
  const reason = id === 'PLC12' ? 'rub pa očitanje' : 'zajednička odluka';
  return [haveA, outcomeA, outcomeB, haveB, haveA && haveB && source === pilotSource(id, 'B') &&
    firstDifference >= 0 && answers.firstRow === String(firstDifference) && answers.reason === reason && measured];
}

export const pilotCriteria = (id: PlanPilot) => [
  'Ponovljiv A', id === 'PLC12' ? 'Impuls između očitanja' : 'Ovisnost o redoslijedu',
  id === 'PLC12' ? 'Očitanje pomaknutog i rubnog impulsa' : 'Skupna obrada i razmaknuti događaji',
  'Ponovljiv B', 'Dokaz prve razlike',
];

export function pilotExport(d: Draft): string[] {
  if (!isPlanPilot(d.unit)) return [];
  const id = d.unit;
  const a = replayCaptured(id, d.experiments || {}, 'A');
  const b = replayCaptured(id, d.experiments || {}, 'B');
  const diff = /^\d+$/.test(String(d.inputs.firstRow)) ? a[Number(d.inputs.firstRow)] : undefined;
  const lines = [
    'Predviđanja A / B / neovisni slučaj · ' + ['predictionA', 'predictionB', 'predictionN'].map(k => d.inputs[k] || '—').join(' / '),
    'Očitano u A / B · ' + [d.inputs.measuredA || '—', d.inputs.measuredB || '—'].join(' / '),
    'Odabrani prvi razlaz · ' + (diff ? pilotRow(id, diff).slice(0, id === 'PLC12' ? 1 : 3).join(' · ') : '—'),
    'Odabrano pravilo · ' + (d.inputs.reason || '—'),
  ];
  for (const [label, rows] of [['A', a], ['B', b], ['N', d.inputs.probeRan === 'da' ? runPilotProbe(id) : []]] as const) {
    if (!rows.length) continue;
    const setup = label !== 'N' ? pilotSource(id, label) : id === 'PLC12' ? pulseSource(100) : grouped + ' · događaji u 100 i 200 ms';
    lines.push('Pokus ' + label + ' · ' + setup, pilotColumns(id).join(' | '), ...rows.map(f => pilotRow(id, f).join(' | ')));
  }
  return lines;
}
