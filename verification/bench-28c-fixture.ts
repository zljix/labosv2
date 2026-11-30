import { appendReading, benchGroup, prototypePart, type Reading } from '../src/grading/benchEvidence';
import { keyOf, terminals, type Circuit } from '../src/circuit/model';
import { practiceCriteria } from '../src/grading/practiceCriteria';
import { responseFile, trialFile, trialSnapshot } from '../src/grading/snapshot';
import type { ExerciseId } from '../src/lessons/collectionPlans';
import type { Project } from '../src/project/model';
import { modifiedPractice } from './collection-solution-fixture';

export function practicalWork(key: string, p: Project) {
  const id = key.split('/')[1] as ExerciseId,
    c = structuredClone(p.circuit) as Circuit;
  const save = (value: Reading) => Object.assign(p.files, appendReading(p, value));
  p.files[trialFile(0)] = trialSnapshot(p);
  const changes = modifiedPractice(id, p);
  p.files[trialFile(1)] = trialSnapshot(p, changes);
  p.files[responseFile] = String(practiceCriteria[id].answer + 1);
  p.circuit = c;
  const pads = terminals(c.components.find((part) => part.kind === 'board')!);
  switch (benchGroup(key)) {
    case 'probe': {
      const rail = keyOf(pads.find((k) => k.role === '3v3')!),
        gnd = keyOf(pads.find((k) => k.role === 'ground')!);
      save({ kind: 'probe', mode: 'V', power: true, a: rail, b: gnd, circuit: c });
      const broken = structuredClone(c),
        wire = broken.wires.shift()!,
        a = keyOf(wire.from),
        b = keyOf(wire.to);
      save({ kind: 'probe', mode: 'spoj', power: false, a, b, circuit: broken });
      save({ kind: 'probe', mode: 'spoj', power: false, a, b, circuit: c });
      break;
    }
    case 'divider':
      save({ kind: 'divider', ldr: 10000, fixed: 10000, expected: 2048 });
      save({ kind: 'divider', ldr: 30000, fixed: 10000, expected: 1024 });
      break;
    case 'reference':
      for (const ref of [20, 30, 50]) save({ kind: 'reference', ref, reading: ref - 2, offset: 2 });
      break;
    case 'prototype': {
      const part = prototypePart(id);
      const gpio = keyOf(pads.find((k) => k.gpio === (part === 'SG90' ? 14 : 4))!);
      const broken = structuredClone(c);
      broken.wires = broken.wires.filter((w) => keyOf(w.from) !== gpio && keyOf(w.to) !== gpio);
      save({
        kind: 'part',
        name: part,
        reason:
          part === 'SG90' ? 'Položaj zadajemo trajanjem impulsa.' : 'Temperaturu čitamo sabirnicom 1-Wire.',
      });
      save({ kind: 'wire', circuit: broken });
      save({ kind: 'wire', circuit: c });
      break;
    }
  }
  return p;
}
