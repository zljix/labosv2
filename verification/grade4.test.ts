import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { courses, common, byId, plcRequired } from '../src/grade4/catalog';
import { fresh, importDraft, jsonDraft } from '../src/grade4/drafts';
import {
  scenarios,
  scenarioWorker,
  sequenceInputs,
  evaluateProbes,
  type Frame,
} from '../src/grade4/scenarios';
import { divider, probe } from '../src/lessons/MeasurementBench';
import { ledCircuit } from '../src/lessons/CollectionProgram';
import { keyOf, terminals } from '../src/circuit/model';
import { schoolDraft, documentOf, parseDocument } from '../src/grade4/school';

test('annual hours, full catalog, separate path addresses and durable draft round trip', () => {
  assert.equal(byId.size, 29);
  assert.equal(courses.iot2.length, 20);
  assert.equal(courses.us2.length, 15);
  assert.deepEqual(
    courses.iot2.filter((u) => courses.us2.includes(u)),
    common,
  );
  assert.equal(
    courses.iot2.reduce((sum, u) => sum + u.sim, 0),
    114,
  );
  assert.equal(courses.us2.reduce((sum, u) => sum + u.sim, 0) + plcRequired.length * 2, 84);
  for (const path of ['iot2', 'us2'] as const)
    for (const u of courses[path]) {
      const d = fresh(path, u.id);
      d.note = 'Izmjena ' + u.id;
      assert.deepEqual(importDraft(jsonDraft(d), path, u.id), d);
      assert.deepEqual(schoolDraft(parseDocument(documentOf(d, 'student'))), d);
    }
  assert.throws(() => importDraft(jsonDraft(fresh('iot2', 'Z1')), 'us2', 'Z1'));
});
test('all common and embedded programs replay deterministic data and detect an incorrect pupil program', () => {
  for (const [id, s] of Object.entries(scenarios)) {
    function execute(source: string, inputs = sequenceInputs(s)): Frame[] {
      let result: Frame[] = [];
      const self: { onmessage?: Function; postMessage: (v: any) => void } = {
        postMessage(v) {
          assert(!v.error, v.error);
          result = v.result;
        },
      };
      runInNewContext(scenarioWorker, { self, structuredClone });
      self.onmessage!({ data: { source, inputs } });
      return result;
    }
    const checks = evaluateProbes(s, execute(s.source));
    assert.equal(
      checks.every((c) => c.pass),
      id !== 'U6',
      id,
    );
    assert(!evaluateProbes(s, execute('function korak(){return {};}')).some((c) => c.pass), id);
    if (id === 'U6') assert(evaluateProbes(s, execute(scenarios.U5.source)).every((c) => c.pass));
    if (id === 'U9') {
      const before = execute(s.source),
        after = execute(
          s.source,
          sequenceInputs(s).map((i) => ({ ...i, histereza: 10 })),
        );
      assert(after.at(-1)!.output.promjene < before.at(-1)!.output.promjene);
    }
  }
});
test('third-year probes observe real wire connectivity and polarity, light divider follows the worksheet', () => {
  const circuit = ledCircuit(),
    pins = terminals(circuit.components[0]),
    supply = keyOf(pins.find((p) => p.role === '3v3')!),
    ground = keyOf(pins.find((p) => p.role === 'ground')!);
  assert.equal(probe(circuit, supply, ground, true, 'V'), '3,30 V');
  assert.equal(probe(circuit, ground, supply, true, 'V'), '-3,30 V');
  const wire = circuit.wires[0];
  assert.match(probe(circuit, keyOf(wire.from), keyOf(wire.to), false, 'spoj'), /Kontinuitet/);
  const open = { ...circuit, wires: circuit.wires.slice(1) };
  assert.match(probe(open, keyOf(wire.from), keyOf(wire.to), false, 'spoj'), /Različiti/);
  assert.equal(divider(10000, 10000), 1.65);
  assert(divider(1000, 10000) > divider(40000, 10000));
});
