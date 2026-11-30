import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { courses } from '../src/grade4/catalog';
import {
  fresh,
  previousProjectUnit,
  transferProject,
  previousDraftScopes,
  readDraft,
  writeDraft,
} from '../src/grade4/drafts';
import { lightTiming, lightResponse, sameLightStimuli } from '../src/grade4/lightTiming';
import type { Frame } from '../src/grade4/scenarios';
import { benchResults, appendReading, type Reading } from '../src/grading/benchEvidence';
import { collectionProfile } from '../src/grading/collections';
import { ledCircuit } from '../src/lessons/CollectionProgram';
import { oneWireCircuit } from '../src/circuit/oneWireExamples';
import { keyOf, terminals } from '../src/circuit/model';
import { newProject } from '../src/project/model';
import registry from '../school/grader/profiles.json';

test('IoT 2 continues the previous project with an independent database and fresh assessment', () => {
  const units = courses.iot2.filter((u) => u.id.startsWith('I')).map((u) => u.id);
  assert.equal(units.length, 14);
  for (const [index, id] of units.entries()) assert.equal(previousProjectUnit('iot2', id), units[index - 1]);
  assert.equal(previousProjectUnit('us2', 'U9'), undefined);
  assert.equal(previousProjectUnit('iot2', 'Z2'), undefined);
  const a = fresh('iot2', 'I5'),
    b = fresh('iot2', 'I6');
  a.model = 'model I5';
  a.orm = 'ORM I5';
  a.api = 'API I5';
  a.bytes = new Uint8Array([19, 70]);
  a.note = 'Zaključak za I5';
  a.evidence = ['prvi pokus'];
  a.checks = [{ label: 'A', pass: true, actual: '1', expected: '1' }];
  b.note = 'Zadržati bilješku učenika';
  b.logs = [{ request: b.request, response: { status: 201 } }];
  const result = transferProject(b, a);
  assert.equal(result.unit, 'I6');
  assert.deepEqual([result.model, result.api, result.orm], [a.model, a.api, a.orm]);
  assert.equal(result.note, b.note);
  assert.deepEqual([result.evidence, result.checks, result.logs, result.frames], [[], [], [], []]);
  assert.equal(result.experiments, undefined);
  assert.deepEqual(result.bytes, a.bytes);
  result.bytes![0] = 0;
  assert.equal(a.bytes[0], 19);
  assert.deepEqual(a.evidence, ['prvi pokus']);
  assert.throws(() => transferProject(fresh('iot2', 'I7'), a));
  assert.throws(() => transferProject(fresh('us2', 'U9'), a));
});
test('previous school attempts are offered only within the pupil account or personal workspace', async () => {
  Object.defineProperty(globalThis, 'location', { value: { pathname: '/28c/' }, configurable: true });
  const d = fresh('iot2', 'I5');
  for (const scope of ['skola/1/10/4', 'skola/11/10/6', 'skola/1/20/5', 'osobni'])
    await writeDraft(d, 0, scope);
  await writeDraft(fresh('iot2', 'I6'), 0, 'skola/1/30/19');
  assert.deepEqual(await previousDraftScopes('I5', 1), ['skola/1/20/5', 'skola/1/10/4']);
  assert.deepEqual(await previousDraftScopes('I5', 2), []);
  assert.deepEqual(await previousDraftScopes('I5'), ['osobni']);
  assert.equal((await readDraft('iot2', 'I6', 'skola/1/10/4')).revision, 0);
});
test('U9 measures accepted, delayed and unobserved light transitions against the same stimuli', () => {
  const frame = (vrijeme: number, lux: number, relej: boolean): Frame => ({
    input: { vrijeme, lux, prag: 50, prisutan: true, nacin: 'AUTO', prostor: 'učionica' },
    output: { relej },
  });
  const a = [
    frame(0, 70, false),
    frame(100, 45, false),
    frame(300, 45, true),
    frame(500, 80, false),
    frame(600, 40, false),
    frame(800, 70, false),
  ];
  const result = lightTiming(a)!;
  assert.equal(result.switches, 2);
  assert.deepEqual(result.events.map(lightResponse), [
    '200 ms',
    '0 ms',
    'Bez odziva u promatranom intervalu',
    'Relej je već u traženom stanju',
  ]);
  const b = structuredClone(a);
  b[1].input.histereza = 15;
  b[1].output.relej = true;
  assert(sameLightStimuli(a, b));
  b[0].input.lux = 65;
  assert(!sameLightStimuli(a, b));
  assert.equal(lightTiming([a[2], a[0]]), undefined);
  assert.equal(lightTiming([{ input: a[0].input, output: {} }]), undefined);
});
test('third-grade probes require a measured supply and the same two terminals before and after repair', () => {
  const p = newProject(),
    good = ledCircuit(),
    broken = structuredClone(good);
  const wire = broken.wires.shift()!,
    a = keyOf(wire.from),
    b = keyOf(wire.to),
    pads = terminals(good.components[0]);
  const rail = keyOf(pads.find((k) => k.role === '3v3')!),
    gnd = keyOf(pads.find((k) => k.role === 'ground')!);
  const save = (row: Reading) => Object.assign(p.files, appendReading(p, row));
  p.files['mjerni-zapisnik.txt'] = '3,30 V, kontinuitet';
  assert.deepEqual(benchResults('iot/V1.2', p), [false, false]);
  save({ kind: 'probe', mode: 'V', power: true, a: rail, b: gnd, circuit: good });
  save({ kind: 'probe', mode: 'spoj', power: true, a, b, circuit: broken });
  save({ kind: 'probe', mode: 'spoj', power: false, a, b, circuit: good });
  assert.deepEqual(benchResults('iot/V1.2', p), [true, false]);
  save({ kind: 'probe', mode: 'spoj', power: false, a, b, circuit: broken });
  save({ kind: 'probe', mode: 'spoj', power: false, a: b, b: a, circuit: good });
  assert.deepEqual(benchResults('us/V1.3', p), [true, true]);
});
test('LDR, reference calibration and a DS18B20 prototype are evaluated from the recorded values and topology', () => {
  const p = newProject(),
    save = (row: Reading) => Object.assign(p.files, appendReading(p, row));
  save({ kind: 'divider', ldr: 10000, fixed: 10000, expected: 12 });
  assert.deepEqual(benchResults('iot/V1.5', p), [false, false]);
  save({ kind: 'divider', ldr: 10000, fixed: 10000, expected: 2048 });
  save({ kind: 'divider', ldr: 10000, fixed: 10000, expected: 2048 });
  assert.deepEqual(benchResults('iot/V1.5', p), [true, false]);
  save({ kind: 'divider', ldr: 30000, fixed: 10000, expected: 1024 });
  assert.deepEqual(benchResults('iot/V1.5', p), [true, true]);
  for (const ref of [20, 30, 30]) save({ kind: 'reference', ref, reading: ref - 2, offset: 2 });
  assert.deepEqual(benchResults('us/V1.7', p), [true, false]);
  save({ kind: 'reference', ref: 50, reading: 48, offset: 2 });
  assert.deepEqual(benchResults('us/V1.7', p), [true, true]);
  const c = oneWireCircuit('ds18b20'),
    broken = structuredClone(c);
  const board = c.components[0],
    gpio = keyOf(terminals(board).find((k) => k.gpio === 4)!);
  broken.wires = broken.wires.filter((w) => keyOf(w.from) !== gpio && keyOf(w.to) !== gpio);
  p.circuit = c;
  save({ kind: 'part', name: 'DHT22', reason: 'Provjera vrste dijela' });
  save({ kind: 'wire', circuit: c });
  save({ kind: 'wire', circuit: broken });
  assert.deepEqual(benchResults('us/V3.1', p), [false, false]);
  save({ kind: 'part', name: 'DS18B20', reason: 'Mjeri temperaturu na sabirnici 1-Wire.' });
  save({ kind: 'wire', circuit: c });
  assert.deepEqual(benchResults('us/V3.1', p), [true, true]);
  p.circuit = broken;
  assert.deepEqual(benchResults('us/V3.1', p), [true, false]);
});
test('nineteen current rubrics total ten points and retain their previous assignment profiles', () => {
  const profiles = registry.profiles.filter((p) => p.checkerVersion === '28C.1');
  assert.equal(profiles.length, 19);
  for (const p of profiles) {
    assert.deepEqual(collectionProfile(p.taskKey), p);
    assert.ok(registry.profiles.some((old) => old.id === keyToOld(p.id)));
    assert.equal(
      p.criteria.reduce((n, c) => n + c.maxPoints, 0),
      10,
    );
  }
  function keyToOld(id: string) {
    return id.replace(/@(\d+)$/, (_, n) => '@' + (Number(n) - 1));
  }
});
