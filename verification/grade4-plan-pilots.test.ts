import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  assessPilot, pilotInputs, pilotReplay, pilotSource, pulseSource, replayCaptured, runPilotProbe, type PlanPilot,
} from '../src/grade4/planPilots';
import type { Experiment, Experiments } from '../src/grade4/experiments';

function record(id: PlanPilot, slot: 'A' | 'B'): Experiment {
  return {kind: 'koraci', source: pilotSource(id, slot), inputs: pilotInputs(id)};
}

test('PLC12 odvaja stanje priključka od procesne slike i zadržava Q1/H1 do novog RESET-a', () => {
  const inputs = pilotInputs('PLC12');
  const a = pilotReplay('PLC12', pulseSource(30), inputs), b = pilotReplay('PLC12', pulseSource(80), inputs);
  const at = (time: number) => inputs.findIndex(f => f.vrijeme === time);
  assert.deepEqual(a.filter(f => f.output.wire === 1).map(f => f.input.vrijeme), [30, 40, 50, 60]);
  assert.ok(a.every(f => f.output.q === 0 && f.output.image === 0));
  assert.equal(b[at(80)].output.image, 0);
  assert.equal(b[at(100)].output.image, 1);
  assert.equal(b[at(120)].output.wire, 0);
  assert.equal(b[at(120)].output.image, 1);
  assert.equal(b[at(200)].output.image, 0);
  assert.equal(b[at(200)].output.q, 1);
  assert.equal(b[at(200)].output.lamp, 1);
  assert.equal(b[at(300)].output.q, 0);
  assert.equal(b[at(300)].output.lamp, 0);
  assert.equal(b[at(300)].output.count, 1);
  assert.deepEqual(b, pilotReplay('PLC12', pulseSource(80), inputs));
  assert.deepEqual(runPilotProbe('PLC12').filter(f => f.output.sampled).map(f => f.output.image), [0, 1, 0, 0]);
  // Falling edges on the sampling instant are applied before reading, too.
  assert.ok(pilotReplay('PLC12', pulseSource(60), inputs).every(f => f.output.q === 0));
});

test('U8.6 izvodi obje permutacije od početnog stanja, pa odvojeno pozitivnu kontrolu', () => {
  const inputs = pilotInputs('U8.6');
  const a = pilotReplay('U8.6', pilotSource('U8.6', 'A'), inputs);
  const b = pilotReplay('U8.6', pilotSource('U8.6', 'B'), inputs);
  assert.deepEqual(a.map(f => f.output.q), [0, 1, 0, 0, 0, 0]);
  assert.deepEqual(a.map(f => f.output.switches), [0, 1, 2, 0, 0, 0]);
  assert.ok(b.every(f => f.output.q === 0));
  assert.deepEqual(b.filter(f => !f.output.decide).map(f => f.input.event), ['smračenje', 'odlazak']);
  const positive = runPilotProbe('U8.6');
  assert.deepEqual(positive.slice(1, 3).map(f => [f.input.vrijeme, f.output.q]), [[100, 1], [200, 0]]);
  assert.ok(positive.slice(3).every(f => f.output.q === 0));
  assert.deepEqual(b, pilotReplay('U8.6', pilotSource('U8.6', 'B'), inputs));
  assert.deepEqual(inputs, pilotInputs('U8.6'));
});

test('pet kriterija daje 10 bodova i selektivno odbija pogrešan ishod ili izmijenjeni pokus', () => {
  for (const id of ['PLC12', 'U8.6'] as const) {
    const plc = id === 'PLC12';
    const pair = {A: record(id, 'A'), B: record(id, 'B')};
    const answers = {predictionA: plc ? 'nijedno' : 'samo mrak prvo', predictionB: plc ? '100' : 'nijedan',
      predictionN: plc ? '100' : 'samo mrak prvo', firstRow: plc ? '10' : '1', probeRan: 'da',
      reason: plc ? 'rub pa očitanje' : 'zajednička odluka', measuredA: plc ? '0' : '2', measuredB: plc ? '1' : '0'};
    const grade = (payload: Experiments, edits = {}) => assessPilot(id, pilotSource(id, 'B'), payload, {...answers, ...edits});
    assert.deepEqual(grade(pair), [true, true, true, true, true]);
    assert.deepEqual(grade(JSON.parse(JSON.stringify(pair))), grade(pair));
    assert.deepEqual(grade(pair, {predictionA: 'pogrešno'}), [true, false, true, true, true]);
    assert.deepEqual(grade(pair, {predictionN: 'pogrešno'}), [true, true, false, true, true]);
    assert.deepEqual(grade(pair, {probeRan: ''}), [true, true, false, true, true]);
    assert.deepEqual(grade(pair, {firstRow: '0'}), [true, true, true, true, false]);
    assert.deepEqual(grade(pair, {measuredA: ''}), [true, true, true, true, false]);
    assert.deepEqual(grade({A: pair.A, B: pair.A}), [true, true, false, false, false]);
    const changed = structuredClone(pair);
    if (changed.A.kind === 'koraci') changed.A.inputs.reverse();
    assert.deepEqual(replayCaptured(id, changed, 'A'), []);
    const dropped = pilotInputs(id).slice(1);
    assert.throws(() => pilotReplay(id, pilotSource(id, 'A'), dropped));
  }
});
