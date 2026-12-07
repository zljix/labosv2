import test from 'node:test';
import assert from 'node:assert/strict';
import { blankProject, parsePlcProject, readProjectText } from '../src/plc/project';
import { diagnostics } from '../src/plc/course';
import { referenceProgram, referenceWires } from '../src/plc/exercises';
import { grade, scenarios } from '../src/plc/check';
import { compile } from '../src/plc/program';
import { replay, type Event } from '../src/plc/runtime';
import { parsePlcProject as parseR4, blankProject as blankR4 } from '../src/plc/legacy/r4/project';
import { diagnostics as oldDiagnostics } from '../src/plc/legacy/r4/course';
import { referenceProgram as oldProgram, referenceWires as oldWires } from '../src/plc/legacy/r4/exercises';
import { grade as gradeR4, scenarios as oldScenarios } from '../src/plc/legacy/r4/check';
import { compile as compileR4 } from '../src/plc/legacy/r4/program';
import { replay as replayR4 } from '../src/plc/legacy/r4/runtime';
import { emptyPacking } from '../src/plc/legacy/r4/packingWorksheet';

const ids = ['PLC01','PLC02','PLC03','PLC04','PLC05','PLC10'] as const;
const languages = ['LAD','FBD'] as const;
for (const id of ids) for (const language of languages) {
  test('R4 frozen contract: ' + id + ' ' + language, () => {
    const old = blankR4(id, language);
    old.program = oldProgram(id);
    old.wires = oldWires(id);
    const question = oldDiagnostics[id];
    old.prediction = { output: question.expected[0], lamp: question.expected[1], terminal: question.terminal };
    assert.deepEqual(referenceProgram(id), old.program);
    assert.deepEqual(referenceWires(id), old.wires);
    assert.deepEqual(diagnostics[id], question);
    assert.deepEqual(scenarios(id), oldScenarios(id));
    // Execute all saved historical scenarios through the two runtimes, not only a score.
    for (const scenario of oldScenarios(id)) {
      let controls: Event['controls'] = { power: true };
      old.events = scenario.steps.map(step => {
        controls = { ...controls, ...step.set };
        return { controls: { ...controls }, cycles: step.cycles };
      });
      const stored = JSON.stringify(old);
      const restored = readProjectText(stored);
      assert.deepEqual(restored, parseR4(JSON.parse(stored)));
      assert.deepEqual(replay(compile(restored.program, language), restored.wires, restored.events),
        replayR4(compileR4(old.program, language), old.wires, old.events));
      const gradeBefore = gradeR4(old);
      assert.equal(gradeBefore.score, 10);
      assert.deepEqual(grade(restored), gradeBefore);
    }
    const broken = structuredClone(old);
    broken.wires = broken.wires.filter(w => !w.includes('H1-'));
    assert.deepEqual(grade(parsePlcProject(broken)), gradeR4(broken));
    const unanswered = structuredClone(old);
    unanswered.prediction = { output: '', lamp: '', terminal: '' };
    assert.equal(grade(parsePlcProject(unanswered)).score, 8);
    assert.deepEqual(grade(parsePlcProject(unanswered)), gradeR4(unanswered));
    assert.deepEqual(blankProject(id, language), blankR4(id, language));
  });
}
test('R4 PLC10 keeps both series and the independent worksheet after JSON import', () => {
  const p = blankR4('PLC10', 'LAD');
  p.program = oldProgram('PLC10');
  p.wires = oldWires('PLC10');
  p.series = {
    normal: [{ controls: { power: true, SW1: true, LS: true }, cycles: 21 }],
    interrupted: [{ controls: { power: true, LS: false }, cycles: 2 }],
  };
  p.packing = { ...emptyPacking(), runs: { A: true, B: false }, conclusion: 'Sačuvan trag.' };
  assert.deepEqual(readProjectText(JSON.stringify(p)), p);
  assert.throws(() => parsePlcProject({ ...p, model: 'PLC-700-R5' }));
  assert.throws(() => parsePlcProject({ ...p, rubric: 2 }));
  assert.throws(() => parsePlcProject({ ...p, version: 2 }));
});
